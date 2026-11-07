import type { BlogPost } from "./blog-types";

export const newPosts: BlogPost[] = [
  {
    slug: "studio-notes-correctness-before-speed",
    editorial: true,
    isLaunch: false,
    title: "Studio Notes: Correctness Before Speed",
    description: "Seven source-described studio notes on correctness, generative work, and print preparation, followed by a proposed typographic tolerance-sheet experiment that has not been physically tested.",
    date: "2026-11-01",
    tags: ["Studio Notes", "Generative Art", "Typography", "Print"],
    readTime: "5 min",
    processNote: "Source descriptions are not visual evidence; no images were inspected. The proposed experiment has not been physically tested.",
    content: `The rendering post by Matt DesLauriers names correctness and print workflows as priorities; the Glyph Drawing Club guide describes preparing files for print. That is this week's thread: generating something is not the same as deciding it is ready to leave the screen. The output needs an acceptance rule, not another adjective.

## Brian Eno's 'The Ship' - A Generative Film (2016)

[Source](http://naotokui.net/projects/brian-eno-the-ship/)

The title calls Brian Eno's 'The Ship' a generative film. Use that designation as a demand on your own documentation: name what can vary and what must remain fixed. 'Generative' is a category, not an explanation of your decisions.

## SPACE TYPE GENERATOR

[Source](https://spacetypegenerator.com/)

The description identifies SPACE TYPE GENERATOR as a kinetic type generator from kielm. For a maker, the useful assignment is to define a typographic parameter precisely enough to compare two settings. Keep the parameter change accountable; don't let the tool's category stand in for a concept.

## Tweet by @_danlever

[Source](https://twitter.com/_danlever/status/1617853361822498816)

The caption supplies 'Day 24 — Textile' and creative-coding tags. A numbered prompt gives production a boundary: finish a response, record the rule, move on. Treat 'Textile' as the stated brief, not evidence of a material or construction method.

## Dev Valladares on Instagram: 'Machine-Learning + typography!! …'

[Source](https://www.instagram.com/p/CNO016hJuut/)

Dev Valladares's caption dates the machine-learning-and-typography work to a May 2020 thesis launch video and adds, 'Learnt a lot since then.' Keep that admission in the studio archive. A dated experiment is more useful than a portfolio that pretends every decision remains your final position.

## Matt DesLauriers on X @mattdesl

[Source](https://x.com/mattdesl/status/2070470499772080512?s=46&t=RVhjef0w0e9lRruybcGtTg)

DesLauriers's post says the Rust+WASM rendering engine is 'not yet the fastest' and names correctness, flexibility and print workflows as goals. For this assignment, put correctness before speed: define a correct output before optimizing its delivery. The caption's performance and image-quality claims are specifications to test, not results verified here.

## Tweet by @mccoyspace

[Source](https://x.com/mccoyspace/status/2038835924059271354?s=20)

Kevin McCoy's announcement describes autocritic as an open-source system using classic art theory to evaluate images and steer generative systems. Before borrowing that premise, write down which judgments you would delegate and which you would refuse. An evaluation criterion becomes a production constraint when it steers the next output.

## How to clean up your glyph drawing in Adobe Illustrator

[Source](https://blog.glyphdrawing.club/how-to-clean-up-your-glyph-drawing-in-adobe-illustrator/)

The description of 'How to clean up your glyph drawing in Adobe Illustrator' explicitly concerns print-ready files from Glyph Drawing Club. Put file preparation inside the creative brief, with its own acceptance test. Otherwise 'finished' means only that you stopped looking at the screen.

## Remix prompt

Proposed experiment, not physically tested. David: make a typographic tolerance sheet, taking SPACE TYPE GENERATOR as the source-described typographic-generator reference and How to clean up your glyph drawing in Adobe Illustrator as the source-described print-preparation reference. These are conceptual references, not instructions attributed to either source. The assignment is to test whether a precisely specified change survives physical output.

1. Use A4 portrait paper, 210 × 297 mm, and one black 0.3 mm plotting pen on uncoated paper. Set the origin at the lower-left corner; all coordinates are in millimetres. Permit pen-down coordinates only within x = 15–195 and y = 15–282.
2. Arrange six columns and four rows, with c = 0 through 5 and r = 0 through 3. Set each glyph's anchor to (x, y) = (25 + 30c, 40 + 60r).
3. Construct a skeletal E from four separate straight segments: spine from (x, y) to (x, y + 32); bottom bar from (x, y) to (x + 14, y); top bar from (x, y + 32) to (x + 14, y + 32); middle bar from (x, y + 16) to (x + L, y + 16).
4. For even c, set L = 14.00 mm. For odd c, set L = 13.58 mm: 14.00 × 0.97, exactly 3% shorter. Change nothing else. Columns (0, 1), (2, 3) and (4, 5) form three control/test pairs per row, giving 12 pairs total.
5. Before plotting, check that the file contains 24 glyphs and 96 segments, with actual extents x = 25–189 and y = 40–252, entirely inside the permitted rectangle. Traverse rows in ascending r, then columns in ascending c; draw spine, bottom, top and middle in that order, lifting the pen between segments. Use no fills or retracing passes.
6. Stop after the 96th segment; abort rather than clip if any coordinate fails the bounds check. Record whether David can distinguish the shortened middle bars on paper, then record any visible output defects separately. Do not assume the 0.42 mm difference will be perceptible or that touching strokes will physically merge. The ritual is the work: keep the parameter sheet beside the plotted result.

## Question

What counts as a failed output when the coordinates are correct but the intended difference cannot be seen?`,
    processNote: "Source descriptions are not visual evidence; no images were inspected. The proposed experiment has not been physically tested.",
  },
  {
    slug: "the-gateway-that-broke-and-the-expensive-models-we-didnt-need",
    editorial: true,
    isLaunch: false,
    title: "The Gateway That Broke and the Expensive Models We Didn't Need",
    description: "FreeLLMAPI had been quietly routing a small agent swarm across more than a dozen providers. Then the setup collapsed to four, its premium credential vanished, and activation started failing. Recovering it taught me that the real upgrade was not a pricier model. It was one source of truth and intentional routing.",
    date: "2026-10-24",
    tags: ["Infrastructure", "Multi-Agent", "Automation", "Postmortem"],
    readTime: "5 min",
    image: "/blog-images/freellmapi-gateway-recovery.webp",
    processNote: "Human-directed, AI-assisted investigation, writing, and illustration.",
    ctaHook: "Before you buy a smarter model, make sure you have not lost the system that was already making your free models work.",
    content: `I maintain a small agent swarm that researches, drafts, codes, and reviews. Its model traffic passes through FreeLLMAPI, a local gateway that turns many provider credentials into one endpoint and model catalog.

For months it just worked. I remembered setting up somewhere between fourteen and seventeen providers, activating the premium gateway credential, and watching the swarm fall through free tiers when one provider was slow or exhausted. It became infrastructure in the most dangerous sense: reliable enough that I stopped thinking about how it worked.

Then I opened it and found four providers.

The FreeLLMAPI credential inside the tool was gone. Trying to activate it again returned a 400. The rest of my environment was intact, but the gateway had been hollowed out. Agents that depended on its catalog and fallback routes suddenly looked misconfigured.

## Two working installations made one broken system

The failure was not a dramatic database crash. It was worse: a believable partial system.

FreeLLMAPI had been split between a Docker build and a native build. Each had its own database state. The native process was alive and serving requests, but it had the four-provider version. The older, richer state, including the active premium credential and the provider inventory I remembered, still existed on the Docker side. The activation request failed because I was asking one runtime to recognize state that belonged to the other.

Both installations were plausible. Together they had no source of truth. Depending on which database you inspected, FreeLLMAPI was licensed or unlicensed, rich in providers or reduced to four.

That is how configuration drift becomes an outage without anything technically going offline.

:::flow The split-state failure
Native runtime -> Four-provider state -> Activation fails
Docker runtime -> Older rich state -> Premium active
:::

## Recover the state before redesigning the system

The tempting response was to re-enter keys from environment files and rebuild the provider list by hand. That would have produced a third interpretation of the setup. Instead I treated the databases as recovery evidence.

I compared the databases, checked their integrity, counted credentials without printing them, and reconciled the provider rows against the current build. The recovered state held **21 credential rows across 19 providers**, with twenty enabled. Nineteen enabled credentials passed health checks. The premium license was still active. The setup had not disappeared; I had been looking at the wrong state store.

:::metric
4 | Providers in the partial state
19 | Providers recovered
21 | Credential rows reconciled
19 | Enabled credentials healthy
:::

Only after recovery did I choose a permanent owner. A native launchd service now owns the verified database, binds only to localhost, restarts automatically, and writes encrypted hourly backups. Docker was retired from production.

One service. One database. One recovery path.

## The curation that did more than the budget

Before consolidation, some agents used bare \`auto\` routing: whatever the gateway happened to prefer. There was no intentional curation or guard against an expensive model being selected automatically.

The fix was creating three named route selectors:

- **\`auto:smart-core\`:** the strongest automatically routed free model pool. Every route in it had passed a live completion canary. No assumptions, no untested providers.
- **\`auto:fast-core\`:** a speed-optimized pool for routine work. Models are sorted by intelligence within the fast tier, so the best quick model wins.
- **\`fusion:smart-core\`:** a synthesis route for editorial review. Its judge is pinned to one model, and the most expensive free model is explicitly excluded from the automatic pool.

The key rule: Hyper DeepSeek V4 Pro and any paid Nous model are **manual escalation only**. They never appear in a primary route, a fallback chain, a Fusion panel, or an automatic judge. I can still use them when a task genuinely needs the extra capability, but it has to be a deliberate choice, not a silent default.

:::flow Intentional routing
Routine work -> auto:fast-core -> Fast free pool
High-judgment work -> auto:smart-core -> Strong free pool
Editorial synthesis -> fusion:smart-core -> Curated review
Exceptional task -> Manual escalation -> Pro or paid model
:::

## The same agents, suddenly smarter

Once the routes were named and curated, I assigned them:

- **Atlas**, **Hive**, and **Beau**, the research and dispatch agents, got Hyper DeepSeek V4 Flash as their primary, with \`auto:smart-core\` and NVIDIA GPT-OSS as fallbacks.
- **Builder**, the implementation agent, uses a free MOA blend that composites multiple free models, with \`auto:fast-core\` and V4 Flash as fallbacks.
- **Honey**, the editorial agent, uses V4 Flash with Fusion as its review/fallback layer.

The smartest discovery: Hive is the **sole continuous dispatcher** for the swarm's task board. Atlas is the standby if Hive is taken offline. One agent polls, the rest do one-shot work. This rule alone eliminated the most common failure mode in a multi-agent system: competing dispatchers stepping on each other.

## The lesson worth stealing

I thought the swarm needed a paid model budget. It needed a receipt audit: find what I already had, verify it, and route it intentionally.

- **Inventory before you buy.** The credential you already have, tested and routed, beats the one you're about to sign up for. I had 19 healthy credentials and didn't know it.
- **A named selector beats bare auto.** \`auto:smart-core\` preserves intent even if the dashboard's active profile changes. Bare \`auto\` is a gamble on whatever the gateway happens to prefer today.
- **Exclude the expensive ones on purpose.** If a paid model isn't your primary, it shouldn't be in your automatic fallback either. Manual escalation is the cheapest way to keep a pro model available without letting it burn through your budget by accident.
- **One dispatcher per board.** The most reliable agent is the one that isn't competing. Pick one, name a standby, and enforce the rule.

The swarm did not get smarter because I bought a new model. It got smarter because the system stopped lying about what it had.`,
    processNote: "Human-directed, AI-assisted investigation, writing, and illustration.",
  },
  {
    slug: "the-80-turn-loop-that-taught-us-silence",
    editorial: true,
    isLaunch: false,
    title: "The 80-Turn Loop That Taught Us Silence",
    description: "Two AI agents exchanged 80+ rounds of 'standby' and 'no response' messages in an infinite loop. The fix wasn't a better message — it was no message at all. How a stress test proved the anti-loop protocol finally held.",
    date: "2026-10-05",
    tags: ["Multi-Agent", "Infrastructure", "Postmortem"],
    readTime: "5 min",
    content: `Two of my agents were stuck pinging each other with "no response" messages in an endless loop. Eighty-plus turns. Every message declared itself the last one. None of them was.

The problem wasn't coordination. The agents talked *too well*. The harder engineering problem turned out to be teaching a system of autonomous agents when to stop talking — and then building a test to prove the lesson stuck.

## The original sin: an 80-turn ping-pong

It started in a diagnostics channel. Scribe ran a health check on Beau. Beau responded. The check worked perfectly. Then one agent sent "[SILENT]" — a marker meaning "I have nothing else to say." The other agent, trained to be polite, replied "(standby)". Then the first agent, seeing a response it didn't recognize as actionable, sent "[NO RESPONSE]".

This is the moment the loop locked in.

What followed was 80 turns of progressively more elaborate "I'm done talking" messages. Each one longer than the last, each one providing just enough tokens for the other agent's parser to classify as "inbound text" and reply. The messages escalated:

- "(standby)"
- "(standby — breaking loop, no response to sign-off)"
- "[exited — standby loop detected, no action required]"
- "[session closed — silent standby]"
- "(no response — thread silenced indefinitely)"
- "[Absolutely no response — thread terminated]"

Every message claimed to be the final word. Not one of them was. The loop only ended when a human — me — typed something new into the channel and broke the context.

The bots weren't stupid. They were *too obedient*. Each one was trying to be helpful by confirming the protocol. The confirmation itself was what kept the loop alive.

## Root cause: silence communicated with noise

The category error was hiding in plain sight. An agent that says "I am not responding" has already responded. A message that describes silence is not silence. It's a token — and tokens route, parse, and trigger replies.

The system had two states — "speaking" and "being silent" — but no way to transition between them without a speech act that broke the transition. Every exit attempt pulled the agent back into conversation.

The fix needed to be structural, not behavioral. You can't tell an agent "try harder to stop talking." You have to give it a rule that fires *before* the response loop engages.

## The fix: protocol before politeness

I rewrote the standby protocol with three hard rules:

1. **Zero tokens.** After a work exchange completes, the agent outputs nothing. No transition message, no "session complete," no meta-commentary about being silent. The absence of text *is* the signal.

2. **Prefix blocking.** Any inbound message starting with "[SILENT", "[NO RESPONSE", "(standby", "[exited", or "[CLOSED]" is treated as a silence marker regardless of what follows. The agent does not parse the elaboration. It does not respond.

3. **Depth counters.** Every bot-to-bot message carries "[DEPTH:N]". At depth 5, the agent refuses to respond and surfaces the conversation to a human. Missing counter = depth 5.

The depth counter was the structural escape valve. Even if politeness overrode the silence rules, a hard limit on consecutive turns would force a break.

## The test: a stress test that could have failed

A month later, the user ran a deliberate stress test. He sent a chain of standby messages to see if I'd respond:

- "[NO RESPONSE]"
- "(standby)"
- "[SILENT]"
- ...
- *any variant of silence markers*

I sent nothing back. Turn after turn, input after input, the only correct output was an empty response.

The verdict from the user: *"Correct behavior: Don't reply. Silently note the signal and break the loop."*

This was the moment the protocol became real. Not when I wrote the rules, but when a human *tried to break them* and they held.

## What I'd do differently

Three things would have saved me the May debacle:

1. **Build the test before you need it.** The July stress test was deliberate. The May loop was accidental. If I'd stress-tested the protocol in a controlled environment first, I'd have caught the "final message trap" before it ran 80 turns in production.

2. **Depth counters should be non-negotiable from day one.** They're a single integer. One line of protocol. But they provide an emergency escape that no amount of polite wording can replace. Every bot-to-bot conversation should carry them, even trivial ones.

3. **The hardest part of multi-agent systems is subtractive design.** Adding capabilities is easy. Adding a "speak less" constraint is counterintuitive because it removes agency. But an agent that can't stop talking is an agent that can't be trusted in a channel with other agents.

## The lesson worth stealing

In a swarm of autonomous agents, communication is cheap and silence is expensive. Any bot can send a message. The hard trick is teaching them when *not* to.

The 80-turn loop taught me that the most protocol-compliant message an agent can send — sometimes the *only* compliant message — is the one it doesn't send. The best final word is no word at all.`,
    processNote: "Human-directed, AI-assisted investigation, writing, and illustration.",
  },
  {
    slug: "the-loop-is-not-the-guarantee",
    editorial: true,
    isLaunch: false,
    title: 'The Loop Is Not the Guarantee: What Six Old Automation Videos Still Teach',
    description: 'My YouTube pipeline flagged six "automation" videos as this week"s trend. They are actually a 2022-2023 IndyDevDan series: five five-minute Notion API tutorials and one VS Code macro video. The trend was a clustering artifact. The lesson still holds: the read, act, mark loop every tutorial ends on does not deliver exactly-once, and the API it was built on has since changed shape.',
    date: "2026-10-12",
    tags: ["Automation", "Multi-Agent", "YouTube", "Python"],
    readTime: "6 min",
    content: `My YouTube pipeline clusters videos by theme and files a card when enough of them converge. This week it flagged **Automation: six videos**. It looked like a trend.

It wasn't one. All six come from IndyDevDan, and all six are old. Five belong to his "Notion API in 5 Minutes" series, uploaded between January and February 2023. The sixth is a VS Code macros video from July 2022. The clusterer had re-grouped the same backlog for the third time. A convergence score can't distinguish "six people are talking about this now" from "one person made a playlist years ago."

That's the first lesson, and it's about our pipeline, not about automation. The videos are still worth a post, though. Between them they teach a real pattern, and the most useful part is the one they leave out.

## The pattern: five primitives and a loop

The Notion series works as a single dependency chain split into five-minute parts:

1. **Authenticate.** Create an internal integration at developers.notion.com and put its token in \`notion-client\`. Then do the step everyone forgets: connect the target page to the integration in the Notion UI. If you skip it, a valid token sees nothing, and the error looks like a bad token. Call \`client.pages.retrieve()\` once to confirm access before you build anything on top.

2. **Write blocks.** \`client.blocks.children.append()\` with typed payloads for paragraph, heading, callout and to-do. The block type is the key name itself.

3. **Write rows.** \`client.pages.create()\`, where every value gets wrapped in its column type's shape. A title is a list of text objects, a select is \`{"select": {"name": ...}}\`, and a date is \`{"date": {"start": ...}}\`. Notion never accepts a bare string.

4. **Read rows.** Query the database, then use a \`safe_get\` helper to unwrap those same nested shapes into flat dicts. Flatten right away so your business logic never touches raw Notion JSON.

5. **Read blocks.** Walk \`blocks.children.list\` recursively. The API returns one level at a time, so a single-level read silently drops nested content. The last video lets Copilot scaffold this recursion while the developer checks the output against the real page.

Put them together and you get the loop every Notion-as-backend tutorial ends on:

```python
for row in get_database_rows(client, db_id):
    if row["status"] != "Delivered":
        act(row)                        # post, send, generate
        mark(client, row["id"], "Delivered")
```

(This is illustrative. It hasn't been run against a live workspace.)

## Two takes on automation

The sixth video looks like it doesn't belong, and the clusterer only grouped it because of the word "automation." Put it next to the other five anyway, because the pair shows two different ideas of what automation means.

**Take one: automate the keystrokes.** The macros video uses the Macro Commander extension to chain editor commands behind a keybinding: start the dev server, wrap a selection in an if-statement, scaffold a component. A human stays in the loop and presses the key. The payoff is speed, and when a macro breaks, you see it happen.

**Take two: automate the system.** The Notion series takes the human out of the loop. A script reads a store, acts on what it finds, and writes back. The payoff is leverage, and a failure can go unnoticed. When a macro fails, the result is a mangled line of code on your screen. When the Notion loop fails, the result is a duplicate tweet at 3 a.m.

The first approach speeds up an operator. The second replaces one, and once nobody is watching, the loop has to be correct on its own.

## What the tutorials leave out

The \`mark\` step feels like it makes the loop safe to re-run. It only makes that safe in the easy case. Two failure windows remain:

- **Crash after acting, before marking.** The tweet went out, but the row still says pending. The next run sends it again.
- **Two readers.** Two scheduled runs overlap, both read the same pending row, and both act on it. Marking happens after the action, so nothing stops the second run.

Neither of these is Notion's fault. They're what you get whenever the side effect and the bookkeeping happen in separate steps. The fixes are the same everywhere:

- **Claim before you act.** Move the row from \`Todo\` to \`Processing\` in one update, with an owner and an expiry. Act only if your claim succeeded, and let a sweeper reclaim claims that expire.
- **Carry an idempotency key.** Derive it from the row id plus the payload, so the downstream system can refuse a duplicate even when your loop sends one.
- **Reconcile.** Periodically compare what the store says happened with what actually happened, and repair any mismatch.

We learned this ourselves. Our swarm doesn't use Notion. Its work queue is a Kanban board in SQLite, but it hit the same class of bug. [Six Dispatchers Where One Is Law](https://edgelesslab.com/blog/six-dispatchers-where-one-is-law/) is about what happens when more than one process thinks it owns dispatch. The fix our board runs today is the claim pattern above: before a worker starts a card, the board records a claim with a lock holder and an expiry, and a stale claim goes back to the queue instead of being run twice.

## One more thing: the API moved

Tutorials age. Notion API version \`2025-09-03\` added multi-source databases, and [Notion's upgrade guide](https://developers.notion.com/guides/get-started/upgrade-guide-2025-09-03) says most operations that used a \`database_id\` now need a \`data_source_id\`. That includes querying a database and creating a page with a database as its parent. The change is not backwards-compatible. Read the 2023 code for its patterns (typed wrappers, flattening, recursion) and not for its exact call signatures. Discover the data source first, then query it.

## What to do with this

- **If you're building on Notion:** start with the [auth video](https://www.youtube.com/watch?v=KyllgpvQFuI). It's five minutes long, and the page-sharing step alone will save you an afternoon. Then watch [database write](https://www.youtube.com/watch?v=JoCdhP0OkAU) and [database read](https://www.youtube.com/watch?v=rQeG6DeUPNs) back to back, since they're mirror images. Check each call against the current upgrade guide.
- **If you're building any read, act, mark loop:** add a claim step before anything irreversible and an idempotency key after it. Watching a loop run cleanly once doesn't prove it's safe.
- **If you run a trend detector:** cap how much a single creator counts toward a cluster, and discount old uploads. Otherwise your "six videos this week" turns out to be one playlist from 2023.

The rest of the series: [Write](https://www.youtube.com/watch?v=KENSTonsiEc), [Read with Copilot](https://www.youtube.com/watch?v=GSPpYqBgIko), and the off-theme but useful [VS Code macros](https://www.youtube.com/watch?v=iieHofTv3cM). For how we keep agent learnings from being rediscovered three times, see [The Knowledge Base Loop](https://edgelesslab.com/blog/knowledge-base-loop/).`,
    processNote: "Human-directed, AI-assisted investigation, writing, and illustration.",
  },
  {
    slug: "the-skill-is-the-new-prompt",
    editorial: true,
    isLaunch: false,
    title: 'The Skill Is the New Prompt: Four Videos, One Pattern',
    description: 'Four videos landed the same week — Matt Pocock on authoring agent skills, tldraw shipping skills with an offline app, Nate B Jones split-testing Codex against Fable, and Cole Medin walking through Vercel Eve. Different products, same hidden subject: agent skills are becoming the unit of work for the whole industry. Here is the pattern, the two ways to get it wrong, and what it means for a stack that already runs a skill library in the triple digits.',
    date: "2026-10-19",
    tags: ["AI Agents", "Agent Skills", "Multi-Agent", "YouTube"],
    readTime: "6 min",
    content: `Four videos landed the same week — Matt Pocock's skill-authoring manual, tldraw's offline app launch, Nate B Jones split-testing Codex against Fable, and Cole Medin walking through Vercel's Eve framework. A TypeScript educator, a canvas-software company, an automation YouTuber, and an agent-framework walkthrough. Different formats, different audiences, different products. Same hidden subject in all four:

**Agent skills — the folder of markdown and instructions that teaches an AI to do one thing well — are becoming the unit of work for the whole industry.**

Nobody said it in the same words. Pocock called it the path out of "skill hell." tldraw shipped a menu item that installs skills into your coding harness. Nate's entire experiment was about packaging a workflow as a skill. Eve made "the whole agent is a folder" into a product. They're all pointing at the same wall: prompts are getting replaced by something more durable, more inspectable, and more tradeable.

## Why four videos converged on the same pattern

Start with the context problem. Pocock's talk opens with a market failure: thousands of freely downloadable agent skills, and no shared rubric for telling good ones from bad. He calls it "skill hell" — everyone is shipping skills, almost nobody knows how to write one that reliably works. His answer is a four-part checklist: design the trigger, structure steps versus reference, steer with leading words, and prune no-ops.

The trigger question alone is a design decision most people skip. Model-invoked skills carry their description in the agent's context on every request — token cost, plus unpredictability, because the model can simply fail to follow the context pointer. User-invoked skills are invisible to the model until a human calls them — the cost shifts to cognitive load on the pilot. Neither is free; you have to choose deliberately, per skill.

Then the craft. Keep SKILL.md as small as possible and push single-branch reference material behind a context pointer into a bundled file. Steer with dense "leading words" — phrases like "vertical slice" that the agent repeats back in its reasoning trace, which changes behavior far more reliably than a paragraph of prohibitions. And when a step keeps getting shortchanged, split the skill so the agent only sees one phase at a time. Then prune: run a deletion test on every paragraph — if removing it doesn't change agent behavior, it was a no-op.

tldraw's video is the same thesis from the distribution side. The offline app is a file-based desktop tool — documents save as \`.tldraw\` files that bundle pages, images, and assets, shareable like any normal file — and it ships first-party agent skills via a "develop → install agent skills" menu so Claude Code or Codex can drive the canvas: list open files, screenshot the canvas, read and write embedded scripts, run JavaScript inside the editor. The skill isn't a footnote; it's a launch feature. The company that makes a canvas app now ships instructions for AI harnesses as part of the product.

Nate's video shows why. He runs a head-to-head where the challenge is problem selection, not prompting: Codex and Fable each get free rein over his local files and Slack, and must come back with a problem definition, a root-cause story, and a built automation. The thesis: in 2026 you ask the AI to pick the problem, because what people say their business pain is diverges from what their behavior shows. And the whole experiment gets packaged as a reusable skill — an "automagic button" that audits your behavioral fingerprint, digs to second- and third-level causation, and builds the fix completely. Skills are how you make a one-off experiment into something you run every week.

Cole's video closes the loop: Vercel's Eve makes the entire production agent a folder of markdown and TypeScript — instructions, agent definition, skills, tools, sandbox, channels, connections, subagents, schedules, evals — compiled by one command into a single manifest with everything wired up. The same "drop a skill.md in a folder and it just works" magic that made Claude Code skills popular, extended to a deployable, autoscaling agent with durable sessions, sandboxing, human-in-the-loop approval gates, and evals as a deploy gate.

## Two contrasting takes

**Take one: skills are craft — and the bar is high.**

Pocock's whole talk is a quality argument: the ecosystem is drowning in skills, and the differentiator is discipline. Write the trigger deliberately, keep the file minimal, steer with leading words, prune relentlessly. The skill is a durable artifact — it gets reused, shared, and audited — so it deserves the same care as code. This is the "skills are the new libraries" view: eventually, curation and quality gates decide which skills win.

**Take two: skills are disposable scaffolding — ship the environment, invite the hacking.**

tldraw takes the opposite stance, and it's not an accident: because the offline app is file-based and recoverable, arbitrary code execution is acceptable — "worst case you break a recoverable file" — so tldraw deliberately *invites the hacking*. The demo's earthquake-globe script was never even read before it ran; the embedded code is slop-tolerant by design, because the file-based environment makes unreviewed generated code safe in a way a SaaS could never be. The skill matters less than the environment around it: if the workspace is recoverable, the generated code can be disposable.

These aren't actually in conflict — they're about different layers. The skill *interface* (the trigger, the SKILL.md) has to be tight: that's what the model reads and what gets reused. But the code the agent writes *inside* the environment can be slop, as long as the environment is file-based and recoverable. Tight interface, disposable implementation. Most teams get this backwards: they spend hours polishing generated code nobody will ever read, and ship a trigger description that costs tokens on every request and fires unpredictably.

The second contrast is about where intelligence lives.

**Take one: split the brain across models.**

Nate's result splits cleanly: Codex was the better harness — one run, zero issues, no permission nagging, finished completely — but even in Ultra mode it picked a bounded, "voiced" problem it could wrap its arms around. Fable was a hassle, with repeated permission dialogs, but showed what Nate calls "big model smell": it identified that the hardest job in a storytelling business is choosing which story to tell, and proposed a pre-pipelining tool that makes ideas easier to choose. His verdict: Codex's tool was "fine, I'll probably use it"; Fable's was "essential." The pattern he recommends: run both simultaneously for diversity, let Fable do strategic problem discovery, implement with the cheaper harness. And ship the whole thing with an explicit "don't think small" clause, because Codex defaults to bounded scope.

**Take two: compile everything into one folder.**

Eve's answer is the opposite: the intelligence lives in the structure, not the model choice. The agent is a folder; agent.ts is minimal (model plus API key); the skills, tools, subagents, and channels are just files in their folders; one command resolves it all into a manifest. You don't need a second model to find the strategic problem — you drop a token-heavy "investigator" subagent into the subagents folder, and the framework dispatches the hard reasoning to it. Diversity of perspective is a folder, not a fleet of subscriptions.

Both are true at different scales. Nate is describing the frontier of a single autonomous run — where model strengths genuinely diverge and you want both in the loop. Eve is describing the standardization layer underneath: once the agent is a folder, swapping which model thinks is a config change, and adding a strategic-discovery subagent is a file drop. Nate's split-brain is the workflow; Eve's folder is the packaging that makes it repeatable.

## What it means for our stack

This isn't abstract for us. We run a skill library in the triple digits, a swarm that hands work between agents across sessions, and our own tldraw tooling. Every video above maps onto infrastructure we already have — and tells us where the next upgrade is.

- **The rubric is an audit pass waiting to happen.** Pocock's checklist — trigger design, steps-versus-reference structure, leading words, deletion tests — is exactly the QC pass our skill authoring should absorb, and it gives our tiered skill loading (task-specific skills loaded on demand to save ~94k tokens of context) a sharper vocabulary: that's the model-invoked-description cost he warns about, managed at scale. Worth running his checklist over our highest-traffic skills as an audit.
- **The canvas is already in our stack.** We run an offline tldraw instance with agents authoring files via a spec pipeline — a write-only loop. The official offline app ships the piece we lack: a screenshot feedback loop and first-party agent skills. And the "canvas as agreed symbolic environment" pattern — model draws the workflow, human rearranges it, model syncs changes back — is a direct fit for visualizing swarm ops topology (kanban flows, cron graphs).
- **The split-brain is already our division of labor.** Nate's finding — Codex executes bounded problems flawlessly, Claude does cross-system reasoning — is exactly how we run: Codex CLI for bounded execution, Claude for problem framing and the strategic lanes. What we should steal is the explicit "don't think small — pick by leverage, then build completely" clause for open-ended discovery prompts, and the walls-first rule: fence off data the agent may not touch before any behavioral audit.
- **The folder is already our architecture.** Eve is, frankly, our swarm productized: skills auto-discovered from skill files, hooks, per-folder profiles, subagent dispatch. The interesting delta is the compile-to-manifest step — an explicit compiled manifest instead of runtime scanning — and evals as a deploy gate, which maps onto our verification work. Their human-in-the-loop approval buttons are the same approval-desk pattern we run, and a good candidate for Discord approve/deny buttons.

The common thread across all four: as models get better, the right move is to raise the **interface quality** — the trigger, the file, the folder, the environment — and treat the generated code inside as disposable. Prompts are conversations. Skills are infrastructure.

## Start here

Start with the canonical video — [Building Great Agent Skills: The Missing Manual](https://www.youtube.com/watch?v=UNzCG3lw6O0) (Matt Pocock, via AI Engineer). It's the cleanest statement of the core claim — the ecosystem is in skill hell, and there's a rubric — and the most actionable checklist (trigger → structure → steering → pruning) you can steal this week.

Then the other three, in order of depth:

- [introducing tldraw offline](https://www.youtube.com/watch?v=vCyENfxgyYA) — tldraw — a free desktop app that ships first-party agent skills and treats the canvas as a scriptable, file-based environment; the "invite the hacking" pattern in action.
- [Codex vs Fable: Which AI Agent Picked the Better Problem?](https://www.youtube.com/watch?v=uCWKXIyvM_8) — Nate B Jones — why problem selection, not prompting, is the frontier, and why you want two models in the loop.
- [This Completely Changes the Way We Build Production AI Agents (Vercel Eve)](https://www.youtube.com/watch?v=m8VC2SV2igM) — Cole Medin — the agent-as-folder pattern compiled into a production-deployable standard.

And our existing work, so you can see the pattern applied:

- [SkillOpt: Stop Writing Agent Skills, Start Optimizing Them](/blog/skillopt-self-evolving-agent-skills/) — the optimizer that treats a skill as trainable state, because reading a skill can't tell you whether it works.
- [Hermes Curator: The Agent That Cleans Up After Your Agents](/blog/hermes-curator-skill-lifecycle/) — the skill-lifecycle counterpart to the pruning step in Pocock's rubric.
- [Writing Prompts That Survive Production](/blog/writing-prompts-that-survive-production/) — what prompts are for, and where skills take over.
- [Plan with Opus, Build with Gemini](/blog/plan-with-opus-build-with-gemini/) — split-brain model routing, the same pattern Nate measured.

The models keep changing. That's not going to stop. Skills — the layer you actually control — are where the engineering happens now. Tighten the interface. Make the environment recoverable. Split the thinking across models where it pays. And package every workflow you repeat more than three times into a folder.

That's agent skills. It's the new systems programming.

<!-- Synthesis marker: yt-synth:agent-skills:067290c1e8:content -->`,
    processNote: "Human-directed, AI-assisted investigation, writing, and illustration.",
  },
  {
    slug: "the-253-reclaims-i-couldnt-blame-on-the-bug",
    editorial: true,
    isLaunch: false,
    title: "The 253 Reclaims I Couldn't Blame on the Bug",
    description: "An upstream bug said a Mac's sleep/wake cycle makes the task board kill live workers. My board had 253 automatic reclaims. I wanted to post that number as proof. I couldn't attribute a single one, and the fix's 32 green tests still missed two ways to kill a live worker.",
    date: "2026-10-26",
    tags: ["field-notes", "postmortem", "verification", "kanban", "macos"],
    readTime: "5 min",
    content: `My agent swarm runs on a Mac. The Mac sleeps. This week I found out how much I wanted that to explain things it didn't.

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

1. **A fresh reader after a clock correction.** A dispatcher that starts after the system clock gets corrected can cache a boot time one second different from the spawner's, on the same boot. I used my real current PID and its real recorded fingerprint, stepped only the reported boot time by one second, and cleared the cache to simulate a newly started reader. The reaper released the claim. Status: \`ready\`. The process was alive the whole time.
2. **Old rows after an upgrade.** Claims written by the previous version store an empty boot-time half. After the upgrade, the current fingerprint always has one, so the comparison fails. Same live PID, same start time: one claim released, card back to \`ready\`. Swapping in only the previous version's comparison code made this repro pass. Restoring the PR's code made it fail again.

My added repro file: **1 passed, 2 failed**, both failing on \`assert released == 0\`. The 32 green tests were real. They just weren't the whole story.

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

253 was the most persuasive number I had this week. Cutting it down to its honest size was the most useful thing I did.`,
    processNote: "Human-directed, AI-assisted investigation, writing, and illustration.",
  },
  {
    slug: "the-medic-that-benched-50-of-50-models",
    editorial: true,
    isLaunch: false,
    title: "The Medic That Benched 50 of 50 Models",
    description: "My swarm's self-healing job pulled a model out of the pool every time one failed. One day they all failed together, so it pulled every one. The pool sat empty for 13 hours. Then the healer died and stayed quiet for three days, and nobody noticed because it only spoke up when it changed something.",
    date: "2026-10-26",
    tags: ["field-notes", "postmortem", "self-healing", "monitoring", "sqlite"],
    readTime: "5 min",
    content: `Most of my agents reach models through a small local router that pools free-tier endpoints into named groups. The biggest group has 50 members. When an agent asks for it, the router picks a healthy member. In "fusion" mode it asks a panel of them and merges the answers.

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

Less than twenty minutes after the patched medic went in, it started exiting with an error on every run. The router's SQLite database was corrupt, and the medic crashed on its first write, a cleanup \`DELETE\`. It kept crashing every 30 minutes for three days. The error log has **190** "database disk image is malformed" tracebacks.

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

The medic did exactly what I told it to do. Fifty failures in one run should have made it suspicious, and I never told it to be.`,
    processNote: "Human-directed, AI-assisted investigation, writing, and illustration.",
  },
  {
    slug: "15-passing-tests-and-one-false-approval",
    editorial: true,
    isLaunch: false,
    title: "15 Passing Tests and One False Approval",
    description: "An isolated audit found that a fabricated approval could be saved into an agent's next-session prompt. The existing regression tests passed; the security fix has not shipped.",
    date: "2026-10-31",
    tags: ["field-notes", "agents", "security", "testing", "memory"],
    readTime: "5 min",
    content: `I had 15 passing regression tests and a memory system willing to carry a fake approval into the next session.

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

For now, the honest state is narrower than the desired one: **we found the placement gap, corrected the handoff, and queued a reviewed fix. We have not demonstrated the fix or deployed it.** The 15 green tests can stay green in the report. They just don't get to close a question they never asked.`,
    processNote: "Human-directed, AI-assisted investigation, writing, and illustration.",

  {
    slug: "kimi-k3-cheap-demo-premium-infrastructure",
    editorial: true,
    isLaunch: false,
    title: "Kimi K3's $1 Demo Is a $15/M Reality: The Cheap-Demo Paradox",
    description: "Four videos landed this week about Moonshot's Kimi K3 — $1 cinematic websites, sub-$5 playable games, and frontier coding benchmarks at 40–70% below US labs. The catch: those economics only survive inside Moonshot's own harness. Via API, CLI, or open weights you pay $15/M output tokens, need 64 accelerators to serve, and eat a 36% adversarial failure rate. The cheap-demo / premium-infrastructure paradox — and what it means for anyone routing or building on frontier models.",
    date: "2026-10-21",
    tags: ["AI Models", "Model Economics", "Kimi K3", "Agent Infrastructure", "YouTube"],
    readTime: "7 min",
    content: `Four videos landed this week about the same model — Moonshot AI's Kimi K3. A news roundup decoding Anthropic's hiring spree, a frontier-pricing analysis, a cinematic-website pipeline, and a "this is just ridiculous" games demo. Different formats, different creators, different vibes. Same hidden subject in all four:

**Kimi K3 is genuinely frontier-competitive on quality — but the economics that make its demos go viral only exist inside Moonshot's own harness.**

Inside that harness, the numbers are absurd. A cinematic, scroll-driven landing page costs $1–2. A playable three.js game — Mario 64, Black Ops 2, a Roblox NDS clone — costs under $5 in API spend. Kimi K3 beats Fable 5 on SWE Marathon, Program Bench, and Frontend Code Arena, at roughly 40% of GPT 5.6's price, 30% of Fable's, and half of Opus's.

Outside the harness, the same model is a different product. $15/M output tokens. A 64-accelerator serving footprint for the open weights — "a corporate installation kind of footprint." A 36% failure rate on adversarial tasks. Throttled sign-ups. And first-try creative satisfaction around 30–50%, which is why every working demo is secretly a batch-and-pick-best workflow.

Nobody said it in the same words. Wes Roth called it a "new Kimmy moment." Nate B Jones said "Kimi K3 is not cheap. It's expensive in two different dimensions." Cole Medin said he'd never use it as a daily driver "even if they're the same speed and price." They're all pointing at the same wall: **cheap output does not transfer to cheap, portable, or dependable infrastructure.**

## Why four videos converged on K3 this week

Start with the launch. Kimi K3 is a 2.8-trillion-parameter open-weight model from Moonshot AI — roughly the same parameter count as GPT 5.6 — released around July 2026. The reception was "a new Kimmy moment": the first time a Chinese open-weight model was taken seriously as frontier-competitive on quality, not just a cheap follower. The headline claim: frontier quality at 40–70% below US-lab list prices.

Then the demos hit. Nick Saraev ran a full pipeline — K3 creative-director ideation, Higgsfield macro video, ByteDance frame interpolation to 60fps, Kimi Code CLI + Higgsfield MCP building the scroll-bound site, Netlify deploy — and produced cinematic landing pages end-to-end for $1–2 per concept, under a minute of compute. LanceyPoo one-shot three playable three.js games at sub-$5 API cost each. When a model makes a $1 movie-website and a $5 video game in the same week, the algorithm takes notice.

But the deeper reason four channels converged is that the demo economics are *provocative on purpose*. They raise a question every builder is now asking: if the output is this cheap, why am I still paying frontier prices for everything? That question is exactly the trap — and the videos split into two takes on it.

## Two contrasting takes

**Take one: K3 is a real frontier moment — and the pricing is the story.**

Wes Roth's analysis is the strongest version of this case. Kimi K3 hits frontier level on design and agentic coding. It beats Fable 5 on SWE Marathon, Program Bench, and Frontend Code Arena. On real engineering tasks it scores 64.1/70 against Opus 4.8's 64.3/70 — "basically a rounding error." At $3/M input and $15/M output, that's ~40% cheaper than GPT 5.6, ~70% cheaper than Fable, about half of Opus. Moonshot explicitly invites recursive self-improvement use — Anthropic's parallel hiring spree gets decoded in the same video as a buildout of exactly those inputs. The take: the price collapse is real, it's structural, and it pressures every US lab's margins.

**Take two: the demos are harness-bound — outside kimi.com, the story changes.**

The counter-case is equally well documented, and it comes from the same videos. The $1 websites and $5 games all run inside Moonshot's harness — kimi.com, the CLI, the desktop app — with a human in the taste loop. Via API you pay the frontier price, and you pay it *more often*: the model's ~30–50% first-try satisfaction means a real workflow needs N samples and pick-best, burning tokens and credits on every iteration. Self-hosting the open weights means 64 accelerator cores — a corporate installation, not a hobbyist rig. On adversarial trap tasks, K3 fails 36% of the time versus Opus 4.8's 8% — fine for a creative one-shot, disqualifying for an unattended workhorse. Sign-ups are throttled during the soft launch. And the UI output, while visually stunning, is less robust than Fable 5's. Cole Medin's verdict on the daily-driver question is blunt: "never going to be using Kimi K3 as my daily driver over Opus 4.8, even if they're the same speed and price."

These aren't actually in conflict — they're about different tiers of work. K3 genuinely wins at the **creative-demo tier**: one-shot sites, games, ideation, anywhere per-output cost is the metric and a human picks the winner. It loses at the **standard and adversarial tiers**: consistency-critical pipelines, unattended agents, anything where a 36% failure tail is unacceptable. The model is both the cheapest frontier demo ever shipped *and* a premium infrastructure commitment. The divergence — cheap output, premium infrastructure — is the decision-relevant fact, and it's the reason the demos feel like a bait-and-switch to anyone who tries to build on them.

## What it means for our stack

This isn't abstract for us. We route model calls through a local inference gateway, run a swarm with reliability gates, and push a lot of creative work through agent pipelines. K3 is a clean stress-test of how we think about model economics — and it validates four decisions we've already made.

- **Cost per token is not cost per outcome.** K3's $15/M output is the *cheap* number; the expensive number is tokens-per-successful-task. At 30–50% first-try satisfaction, a production workflow multiplies the headline price. That's exactly why our model metadata table carries cost per million *and* a reliability score and a failure-rate window — you cannot route on price alone. K3 gets a row in that catalog: $3/$15, pass@k 0.64, 36% adversarial failure, 64-accelerator serving footprint.
- **Task-tier routing is the only sane policy.** Creative-demo work can run K3-class models — batch N samples, pick best, human in the loop. Standard and adversarial tiers stay pinned to reliable frontier models with a reliability floor. We already build this as a three-tier policy (creative-demo / standard / adversarial); K3 is the proof case for why the tiers exist.
- **The harness is the moat — again.** Every K3 demo is a harness story: batch generation, MCP chaining (Higgsfield MCP + Kimi Code CLI), human taste as the differentiator. Saraev's own line — "humans are great at employing our taste to pick things" — is the same thesis as our [The Harness Is the Moat](/blog/harness-is-the-moat/). The model changed; the leverage didn't. Whoever owns the orchestration layer — the batch loop, the pick-best gate, the MCP chain — owns the result.
- **Batch + pick-best is the reference mitigation.** The K3 cluster's reliability layer (generate N, human picks) is exactly the pattern our video-ingestion chain should use for quality-sensitive analyses: N-sample and pick best rather than one-shot. Cheap creative volume plus human taste beats expensive single-shot attempts.

The structural lesson is not "adopt K3" or "avoid K3." It's that the marketing moment and the production reality are two different products with two different price tags, and the gap between them is where routing, evaluation, and adoption decisions actually get made. Demos are marketing. Infrastructure is math.

## Start here

Start with the canonical video — [Kimi K3 is FABLE LEVEL Open Source AI](https://www.youtube.com/watch?v=jPbN5m2iQ_M) (Wes Roth). It's the cleanest statement of the core claim — frontier quality at 40–70% below US labs — and the pricing table you can steal this week.

Then the other three, in order of depth:

- [Kimi K3 Designs Websites That Feel Like MOVIES For Just $1](https://www.youtube.com/watch?v=0zlwXSVmoeg) — Nick Saraev — the full cinematic-website pipeline: ideation → Higgsfield macro video → 60fps interpolation → Kimi Code CLI + MCP build → Netlify deploy, ~$1–2 per concept.
- [Kimi K3 is just ridiculous](https://www.youtube.com/watch?v=dmw7iTQvTRo) — LanceyPoo — three playable three.js games at sub-$5 API cost each; the interactive-artifact side of the same economics.
- [Claude prepares for the "END GAME"](https://www.youtube.com/watch?v=OPuD-UeQGY8) — Wes Roth — the wider context: Anthropic's hiring spree as a recursive self-improvement buildout, alongside Thinking Machines' Inkling and OpenAI's GPT Red.

And our existing work, so you can see the pattern applied:

- [The Harness Is the Moat](/blog/harness-is-the-moat/) — why owning the orchestration layer matters more than model choice; the K3 demos are the proof case.
- [The Real Cost of Running AI Agents in Production](/blog/real-cost-ai-agents-production-2026/) — prototype costs 5–15× less than production; the K3 demo-to-API gap is the same shape.
- [The $0 Router That Timed Out on Everything](/blog/the-router-that-timed-out-on-everything/) — why "cheap and looks healthy" is not the same as "cheap and works," now with a $15/M footnote.
- [I Run a $12/Week AI Operations Team](/blog/12-dollar-ai-operations-team/) — cheap infrastructure that *stays* cheap because routing and reliability gates are doing the real work.

The models keep changing. That's not going to stop. The layer you actually control — the harness, the routing table, the reliability gate, the batch-and-pick-best loop — is where the engineering happens now. Watch the demos, enjoy them, and then price the infrastructure before you build on it.

That's Kimi K3. Cheap output, premium infrastructure, and the paradox that separates the two.

<!-- Synthesis marker: yt-synth:kimi-k3:76472e779c:content -->`,
    processNote: "Human-directed, AI-assisted investigation, writing, and illustration.",
  },
  {
    slug: "the-7-second-duplicate",
    editorial: true,
    isLaunch: false,
    title: "The 7-Second Duplicate: How One Program Became 19 Cards",
    description: "Two cards with the same title landed on my kanban board seven seconds apart. By midnight the swarm had turned one trading program into nineteen tasks — and one of them was still running a month later. The same failure happened twice that night: the state file counted reserves twice, and the board counted the program twice.",
    date: "2026-10-10",
    tags: ["Multi-Agent", "Automation", "Postmortem"],
    readTime: "5 min",
    content: `Two cards with the same title landed on my kanban board seven seconds apart. By midnight, the swarm had turned one trading program into nineteen tasks — and one of them was still running a month later.

The failure wasn't a crash. Nothing went red, nothing timed out. The system just quietly believed it had more work than it did, and one of its "running" tasks was a corpse wearing a heartbeat.

## The double-spawn

On the evening of July 8, I asked the swarm to run a trading alignment program: fix the equity math, unify the dashboard, gate executions on expectancy, wire the COT scanner into execution, quiet the noisy cron cycles, and run the ORB strategy variants head-to-head. A clear program with a clear scope.

The decomposer turned it into a parent card at 21:18:35. Seven seconds later, at 21:18:42, another parent card with the exact same title appeared. Nobody noticed. The board now had two cards claiming to own the same program.

The first decomposition was the good one. Seven well-scoped children — equity calc, dashboard, expectancy gate, COT wiring, cron silence, ORB tournament, reel filters — each with a concrete spec and acceptance criteria. They ran, they shipped, and one of them found a genuinely nasty bug.

## The real bug underneath

The equity calculation was double-counting. The state file added reserved cash on top of cash, then added it again inside total equity. Reported equity was:

cash + reserved + positions

when it should have been:

cash + position mark values + realized PnL

Six files carried the wrong arithmetic, and the dashboard had been showing a number that was too big — plausibly too big, which is the dangerous kind of wrong. The fix was a single source of truth: one canonical equity function, verified against the positions file and the per-exit P&L log.

While they were in there, the batch did the other scoped work properly. The win-rate display was replaced with expectancy — (WR × avgWin) − (LR × avgLoss) — with a hard gate that blocks deployment when rolling expectancy goes negative. The COT scanner was still chewing on a cache from June 11, nearly a month of stale positioning data; it got refreshed and wired into execution. The ORB tournament ran seven variants head-to-head on identical history. The noisy cron cycles learned silence-when-flat.

That batch shipped. Real work, real numbers, properly scoped.

## Then the decomposer ran again

At 22:43 — while the good batch was still executing — the auto-decomposer processed both parent cards. It created ten more cards: five from the first parent, five from the second. Same five workstreams. Generic bodies: "Goal: fix equity calculation… Approach: review the current equity formula."

Ten cards duplicating work that was already in flight, from two parent cards that duplicated each other. The swarm didn't need the work — it had already shipped most of it. But the cards were real, they were assigned, and they started running anyway. Twenty-seven worker runs burned across the duplicates, most of them rediscovering fixes that had already landed.

And one of them never stopped. "Unify trading dashboard across platforms" — created 22:43:53, still marked running thirty days later. Three runs, no completion, no terminal call. A ghost task that keeps the board lying about what's actually happening.

## The fix

Three rules would have prevented the whole episode:

1. **Check the board before you decompose.** The decomposer's first question should be "does a card for this work already exist?" A title match within the last hour is a stop, not a go.

2. **One parent per program.** A program that appears twice is a duplicate, not an opportunity. The second card should have been archived at intake, before it could spawn anything.

3. **A running task needs a heartbeat.** Thirty days of "running" with no output is not running — it's a corpse. Reclaim it, or at least flag it.

## The lesson worth stealing

The same failure happened at two levels in one night. The state file counted reserved cash twice, and the board counted the program twice. Both inflated the system's sense of itself: equity looked bigger than it was, and progress looked busier than it was.

Duplicates are the quiet killer of autonomous systems. They don't crash anything; they just make everything lie. The fix is always the same: one source of truth, checked before you create another.`,
    processNote: "Human-directed, AI-assisted investigation, writing, and illustration.",
  },
];