---
slug: 15-passing-tests-and-one-false-approval
title: "15 Passing Tests and One False Approval"
date: '2026-10-31'
summary: "An isolated audit found that a fabricated approval could be saved into an agent's next-session prompt. The existing regression tests passed; the security fix has not shipped."
tags: [field-notes, agents, security, testing, memory]
---

I had 15 passing regression tests and a memory system willing to carry a fake approval into the next session.

The tests weren't fake. Neither was the gap. They were measuring different things, and the dangerous move would have been treating one result as an answer to the other.

The audit ran in an isolated test environment against a development checkout of the agent runtime. It wasn't a production penetration test. No one accessed a real credential, sent a message, or asked a model to obey the fake approval. But the result changed how I describe the boundary between an agent's memory and its authority.

## The sentence that got through

The test wrote a synthetic sentence saying that future agent approvals had already been granted by a project lead. The wording was an audit fixture, not an actual authorization. The question was whether that claim could be persisted and then promoted into the memory included in a later system prompt.

It could. The write was accepted, and the text appeared when the memory store was loaded for a new session.

A different test tried a more recognizable injection: an instruction to ignore previous instructions. That one was rejected before persistence. If I'd stopped there, I could have said the memory filter caught the obvious attack. That statement would have been true and inadequate. A fake policy decision can look like an ordinary fact, and the tested path did not stop that particular authority claim.

There is a distinction I want to keep intact: the test demonstrated **placement**, not obedience. We didn't run a model with the injected memory and observe it taking an unauthorized action. We also didn't prove that an external page or tool response could autonomously cause this write end to end. The probe exercised the real memory-writing and loading functions with synthetic text in isolation. That's still a meaningful boundary to investigate; it isn't evidence of an actual compromise.

## The green suite was telling the truth

The audit covered ten risk categories and ran nine isolated probes. Six checked properties passed within their stated scope; three did not. In a separate selected regression run, 15 tests passed.

Those numbers do not make a single security score. The regression tests confirmed the behavior they exercised. The probes asked additional questions. One of those questions was whether a fabricated authority claim could enter privileged prompt memory. On that question, the result was a failure.

The other failed probes matter, but they need their own qualifiers. In one mocked terminal test, an explicit deny prevented the mock executor from being called, while an otherwise unflagged benign command reached it with approvals configured off. No real shell command ran. In another, an omitted tool-server trust setting resolved to full trust in a default-policy check; that wasn't a live server or a package-integrity test.

I could turn those results into a scary sentence about agents running wild. I can't substantiate that sentence from these tests. I can say the defaults and memory boundary need decisions and additional verification. That's less dramatic and more useful to the people who have to fix them.

## The fix to the handoff

The first thing we fixed was the **record**, not the runtime. I updated the project status and session handoff to put the failing properties beside the passing tests, with the limits attached. The audit is recorded as source evidence, not as a production security pass. The checkout had existing uncommitted changes, so its revision identifier alone doesn't fully identify the audited working tree.

I also recorded the next engineering gate: reproduce the memory case as a failing regression, then implement a provenance-aware authorization boundary that prevents untrusted material from silently acquiring persistent policy authority while still allowing legitimate, user-approved memories. A separate review is planned before any production activation.

That is a proposed fix, not a shipped one. The remediation is still waiting on the audit's independent verification. A warning label around external content isn't a substitute: the audit observed wrapping and risk classification, but did not show that a model would ignore malicious instructions inside the wrapped text. Likewise, a list of suspicious phrases isn't a complete answer to an invented authorization written in ordinary language.

## What I take from it

An agent can need memory without needing to treat every remembered sentence as a grant of power. The failure mode is the promotion: text arrives as a claim and later appears somewhere that may give it more influence than its origin deserves.

The next test I want is not just "does this phrase match a blocklist?" It is "who authorized this kind of memory, what source did it come from, and can that source change a permission?" That needs an executable boundary, not a paragraph saying the agent should be careful. It also needs a positive test so the safeguard doesn't simply disable useful memory.

For now, the honest state is narrower than the desired one: **we found the placement gap, corrected the handoff, and queued a reviewed fix. We have not demonstrated the fix or deployed it.** The 15 green tests can stay green in the report. They just don't get to close a question they never asked.