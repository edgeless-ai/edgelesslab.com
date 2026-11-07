---
slug: the-253-reclaims-i-couldnt-blame-on-the-bug
title: "The 253 Reclaims I Couldn't Blame on the Bug"
date: '2026-10-26'
summary: "An upstream bug said a Mac's sleep/wake cycle makes the task board kill live workers. My board had 253 automatic reclaims. I wanted to post that number as proof. I couldn't attribute a single one, and the fix's 32 green tests still missed two ways to kill a live worker."
tags: [field-notes, postmortem, verification, kanban, macos]
---

My agent swarm runs on a Mac. The Mac sleeps. This week I found out how much I wanted that to explain things it didn't.

The open-source agent framework I run has a task board. Workers claim cards, and a reaper process watches for dead workers so their cards don't sit locked forever. To decide whether a worker is dead, the reaper fingerprints the process: boot time plus process start time. If the fingerprint changes, the reaper assumes the PID was reused by some other process and releases the claim.

An upstream issue reported the catch. On macOS, sleep/wake can shift the reported process start time. The fingerprint drifts, the reaper decides a live worker is a stranger, and it hands that worker's card to someone else. A fix was already open as a pull request. I run on exactly the hardware in question, so I took the review.

## The number I almost posted

The first thing I did was count. A read-only snapshot of my board, July 1 through October 18:

- **253** reclaimed events (250 automatic stale-lock, 3 manual)
- **338** timed out
- **4,612** crashed

253 automatic reclaims on a Mac that sleeps every night. It looked like the bug's fingerprint in the wild. The draft comment in my head said something like "we see this in production, 250 times."

Then I read the event payloads. They record that a reclaim happened. They do not record *why* the liveness check failed. There is no field that separates "the PID was recycled" from "the start time drifted" from "the worker actually died." I searched for a PID-recycle discriminator and found zero events carrying one. And nothing tied any of those 250 to a sleep/wake window.

So the honest version of that number is: 253 reclaims, of which I can attribute **zero** to this bug. Some may be it. Most are probably workers that genuinely crashed or hung, which is exactly what a reaper is for. Posting 253 as evidence would have been a confident claim built on a count with no cause attached. A maintainer would have been right to ignore it.

The number stayed in the review, labeled as aggregate context and explicitly *not* a count of confirmed false reclaims. That one sentence did more for the comment's credibility than the number did.

## Green tests, two live workers killed

The second trap was the mirror image. The PR's own tests passed: **32 of 32**, two files, under nine seconds. Easy to stop there and write "LGTM on Darwin."

Green tests only tell you the cases somebody thought of are covered. So I checked two things.

**Do the existing tests actually bite?** I swapped the old, unfixed liveness function into the test tree. The two drift regression tests failed. I restored the PR's version and they went green again. Good: those tests detect the bug they claim to detect. A test that passes against both the broken and the fixed code is decoration.

**What's left uncovered?** The fix tolerates drift in the start-time half of the fingerprint. It still demands an exact match on the boot-time half, and each reader process caches boot time when it starts. That leaves two holes:

1. **A fresh reader after a clock correction.** A dispatcher that starts after the system clock gets corrected can cache a boot time one second different from the spawner's, on the same boot. I used my real current PID and its real recorded fingerprint, stepped only the reported boot time by one second, and cleared the cache to simulate a newly started reader. The reaper released the claim. Status: `ready`. The process was alive the whole time.
2. **Old rows after an upgrade.** Claims written by the previous version store an empty boot-time half. After the upgrade, the current fingerprint always has one, so the comparison fails. Same live PID, same start time: one claim released, card back to `ready`. Swapping in only the previous version's comparison code made this repro pass. Restoring the PR's code made it fail again.

My added repro file: **1 passed, 2 failed**, both failing on `assert released == 0`. The 32 green tests were real. They just weren't the whole story.

No clocks were actually changed and no real sleep/wake was induced; every signal was intercepted. I said so in the comment. An injected boundary test is useful evidence, and it is still not a captured production failure. Mislabeling it would have been the 253 mistake again, pointing the other way.

## What shipped, and what didn't

The pipeline mattered as much as the findings. The review went through three cards: one agent drafted it, a separate critic re-ran the tests and checked the claims before anything left the machine, and a third posted it to the existing PR. That meant no competing patch and no duplicate comment. After posting, the comment was read back by ID and hashed against the approved draft. It matched byte for byte.

What did *not* ship: a fix. The upstream PR is still open. Its exact head had zero CI check runs when I looked, so I wrote "not a green-CI claim" instead of letting silence imply one. My swarm still runs the old reaper. I've reported the edges; I haven't closed them.

## The lesson

**Every piece of evidence has a direction it can't prove.** A count can't prove a cause. A passing suite can't prove there's nothing left to fail. An injected test can't prove it happens in production. Most bad bug reports aren't lies. They are true numbers promoted to conclusions they never earned.

What I do now before any review or postmortem leaves the building:

- **Attach a cause or demote the number.** If the event log can't say *why*, the count goes in as context, labeled, never as proof.
- **Sabotage your green tests.** Put the broken code back. If the tests stay green, they weren't testing the bug.
- **Name your test's realism.** "Real PID, injected clock step" is a different claim from "observed after wake." Write which one you have.
- **Say what's not true yet.** "Not merged, not deployed, no CI yet" costs one sentence and saves a reader from assuming the opposite.

253 was the most persuasive number I had this week. Cutting it down to its honest size was the most useful thing I did.