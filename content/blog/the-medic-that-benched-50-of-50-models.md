---
slug: the-medic-that-benched-50-of-50-models
title: "The Medic That Benched 50 of 50 Models"
date: '2026-10-26'
summary: "My swarm's self-healing job pulled a model out of the pool every time one failed. One day they all failed together, so it pulled every one. The pool sat empty for 13 hours. Then the healer died and stayed quiet for three days, and nobody noticed because it only spoke up when it changed something."
tags: [field-notes, postmortem, self-healing, monitoring, sqlite]
---

Most of my agents reach models through a small local router that pools free-tier endpoints into named groups. The biggest group has 50 members. When an agent asks for it, the router picks a healthy member. In "fusion" mode it asks a panel of them and merges the answers.

Free tiers are flaky, so I built a medic. Every 30 minutes it sends each enabled member a real-size canary prompt. If a member fails three runs in a row, the medic disables it. Each run it also re-tests three of the disabled members and turns them back on if they pass. On paper, a good design.

This week it took the pool to zero.

## 50 to 0

On Tuesday the main pool lost members one at a time, each after its three strikes, until **0 of 50** were enabled. Every agent routed to that pool started failing with the same error: the profile "has no enabled models." My verifier agent logged **220** of those in a day. Four other agents logged the same error.

The medic's recovery step should have caught it. It didn't, because "re-test three disabled members" meant the same three every run, the top three by priority. Those three really were dead. So every half hour the medic re-tested the same three dead models, confirmed they were dead, and never got to the 22 healthy ones lower on the list. From first error to last, the pool was empty for about **13 hours**.

The deeper bug was what the medic believed a failure meant: that member's fault. But members don't fail independently. When the router hiccups or a shared upstream starts rate-limiting, they all fail in the same run. The medic read that as fifty separate convictions. The log doesn't say what knocked them over that day.

The fix:

1. **All-fail means the shared path is down.** If at least two members were tested and none passed, the medic logs "router-down," counts no strikes, and evicts nothing.
2. **Recovery rotates.** A cursor moves through the disabled list, so each run tests different members.
3. **An empty pool gets a full re-test.** At zero alive, the medic re-tests every disabled member.

Before restoring anything I took a snapshot of the database. Then I turned back on the 22 members that passed a 30,000-character tool-calling canary, and a separate verification pass matched them against the live database.

## The healer goes quiet

Less than twenty minutes after the patched medic went in, it started exiting with an error on every run. The router's SQLite database was corrupt, and the medic crashed on its first write, a cleanup `DELETE`. It kept crashing every 30 minutes for three days. The error log has **190** "database disk image is malformed" tracebacks.

Nobody noticed, and that part is my design. To keep it from spamming me, the medic only sends an alert when it changes something: an eviction, an admission, a recovery. A crash isn't a state change. So the medic's healthy silence and its dead silence looked exactly the same.

The router kept serving, but nothing was evicting dead members or bringing back healthy ones.

My automated on-call job was the opposite. That week it filed **74** incident cards about the router or its pool. Two said the service was down. It was running. The real problem was pool exhaustion: members rate-limited or cooling down, with nothing managing them. **65** of them also spawned a review card, assigned to the verifier agent. The verifier's default model is that same pool. I was asking the broken component to review reports about itself.

## The corruption I can't fully explain

We recovered the database twice. The cause is still not proven. Here is what we know.

- **Correlated, not proven:** the disk was 97 to 98 percent full, and the router's log has 631 "database or disk is full" errors. The router kept writing through them instead of stopping. A repro on a tiny volume with hundreds of disk-full errors stayed clean, so this is the leading suspect, not a cause.
- **Proven, and self-inflicted:** during the recovery, one of my agents copied an old snapshot over the live database file while the router still had it open. That is a known way to produce exactly the "invalid page number" damage we saw at the start. The agent reported it right away. It cost about two days of request telemetry; the config survived because a certified rebuild was staged.

What changed in the router: it now returns a 503 and stops writing when it sees disk-full or corruption errors. It refuses writes and backups with less than 5 GB free, caps the size of its write-ahead log, and syncs fully on commit. After the clean database was swapped in, the medic exited cleanly for the first time in three days.

## What's actually true today

- The medic runs clean. Its recent runs show **6 to 8** of the 50 main-pool members alive. That's a thin pool, not a healthy one.
- The router-down guard has fired **zero** times in the log. That means the guard hasn't been tested in production. It doesn't mean the problem is gone.
- The on-call job filed another fusion-pool card early this morning. Its fingerprinting still treats one shared cause as many separate incidents.

## The lesson

**When everything fails at the same time, suspect the thing they share, and that includes the healer.**

My medic blamed fifty models for one shared failure. My pager blamed the service for an exhausted pool. My review lane trusted a component that was down. Each time, correlated failure got turned into separate verdicts against individual parts.

What I do now with anything that heals or alerts:

- **Give it a correlated-failure rule.** If every member fails in the same run, the healer should stand down and report the shared path, not evict members.
- **Make recovery reach everyone.** Re-testing the same few candidates can get stuck forever.
- **Make its silence prove it's alive.** A job that only reports changes needs a heartbeat, or a crash looks the same as a quiet day.
- **Don't route reviews to the component under review.** If the alert is about a model pool, the reviewer shouldn't run on that pool.
- **Never write over a live database file.** Stop the writer first, or stage the new file and swap it in.

The medic did exactly what I told it to do. Fifty failures in one run should have made it suspicious, and I never told it to be.