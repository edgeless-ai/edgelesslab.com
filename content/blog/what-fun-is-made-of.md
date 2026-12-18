---
slug: what-fun-is-made-of
title: "What Fun Is Made Of: Experience, Verb, Loop, Tension, Systems, Progression, Playtest"
description: "A seven-step path from 'what should this feel like' to 'did it feel like that', with real games at every step and our own small game, Move Like a Bug, worked through it, including the version that didn't make sense."
date: '2026-12-09'
tags:
- Game Design
- Field Notes
- Playtesting
- Move Like a Bug
readTime: 11 min
editorial: true
image: /blog-images/what-fun-is-made-of-path.png
processNote: "Drafted by an AI agent from our project records and test output. Every game example links to a public source; bot win rates are from scripted players, not people."
---

The first version of our browser game had a tidy premise and every part worked, but our first tester's verdict was four words: "doesn't make any sense." We thought it needed a tutorial. It didn't. It needed a reason to move.

This post is about the path we should have walked before writing any code. The frame comes from Liz Howard, who teaches [Game Jam Week at The Multiverse School](https://themultiverse.school/classes/301) and shared the course's day-one design atlas as [@lizthedeveloper](https://www.instagram.com/lizthedeveloper/). Her path runs in seven steps: pick an **experience**, choose **verbs**, build a **loop** out of them, add **tension**, add **systems** that give feedback, add **progression** only after the game is fun without it, then **playtest** against the experience you meant. The taxonomy and the order are hers. The definitions and game examples below are ours, and we picked games that are not on her cards.

![The seven steps from experience to playtest, with what each step looked like in Move Like a Bug](/blog-images/what-fun-is-made-of-path.png)

At every step there are at least three real games you can go and check. After the seven steps we run our own game, [Move Like a Bug](https://edgelesslab.com/play/move-like-a-bug/), through the same path, including where it broke.

## Step 1: Experience, and the families of fun

Start with what the player should feel, not what they should do. Liz groups those feelings into nine families. Her public material names four of them, each with the specific experiences inside it. We could not source the other five from anything public, so we leave them out rather than guess their names. Here are the four, with games that sit squarely inside each one.

**Sensory and embodied: sensation, kinesthesia, rhythm, thrill.** Fun you feel in your hands and body before you think about it.
- [Flower](https://en.wikipedia.org/wiki/Flower_%28video_game%29) (2009): you are the wind. Tilting the controller blows a petal through the grass, and the field blooms behind you.
- [Celeste](https://en.wikipedia.org/wiki/Celeste_%28video_game%29) (2018): a jump, a climb and one air dash, tuned until moving feels good before the level asks anything of you.
- [Thumper](https://en.wikipedia.org/wiki/Thumper_%28video_game%29) (2016): a rhythm game at speed, where every hit lands on the beat and every miss hurts.
- [Burnout 3: Takedown](https://en.wikipedia.org/wiki/Burnout_3:_Takedown) (2004): speed, near misses, and crashes you go looking for.

**Creative and constructive: expression, creation, composition.** Fun from making something that wasn't there before.
- [Townscaper](https://en.wikipedia.org/wiki/Townscaper) (2021): you place blocks and the town arranges itself around them. The pleasure is in the arrangement.
- [Mario Paint](https://en.wikipedia.org/wiki/Mario_Paint) (1992): drawing, stamps and a music composer, and outside its one fly-swatting minigame, no score, no fail state and no right answer.
- [LittleBigPlanet](https://en.wikipedia.org/wiki/LittleBigPlanet_%282008_video_game%29) (2008): the level editor is the game. The shipped levels show you what the tools can do.
- [Dreams](https://en.wikipedia.org/wiki/Dreams_%28video_game%29) (2020): a console game whose main activity is making games, music and animation.

**Transgressive and chaotic: mischief, subversion, destruction.** Fun from doing what you're not supposed to.
- [Goat Simulator](https://en.wikipedia.org/wiki/Goat_Simulator) (2014): a goat, a town and physics. The fun is the trouble you cause.
- [The Stanley Parable](https://en.wikipedia.org/wiki/The_Stanley_Parable) (2013): a narrator tells you which door to take. Disobeying him is the game.
- [Red Faction: Guerrilla](https://en.wikipedia.org/wiki/Red_Faction:_Guerrilla) (2009): buildings come apart piece by piece, and knocking them down is both the tactic and the reward.

**Intellectual: comprehension, deduction, experimentation, strategy.** Fun from working something out.
- [Outer Wilds](https://en.wikipedia.org/wiki/Outer_Wilds) (2019): a solar system on a 22-minute loop. Your ship's log keeps notes, but the only real progress you carry from one loop to the next is what you've learned.
- [Return of the Obra Dinn](https://en.wikipedia.org/wiki/Return_of_the_Obra_Dinn) (2018): name everyone aboard a ghost ship and work out what happened to each of them, from frozen scenes of the moments that mattered.
- [Baba Is You](https://en.wikipedia.org/wiki/Baba_Is_You) (2019): the rules are blocks of words you can push, so you solve a level by rewriting its rules.
- [Into the Breach](https://en.wikipedia.org/wiki/Into_the_Breach) (2018): every enemy shows its attack before it lands, so each turn is a small puzzle about the future.

Picking a family is a commitment. A game that promises comprehension and then hands you a reflex test has broken that promise, however well it plays.

## Step 2: Verbs

Verbs are what the player can actually do. Most good games have very few, and each one does a lot of work.
- [Super Mario Bros.](https://en.wikipedia.org/wiki/Super_Mario_Bros.) (1985): jump. One verb, with a height you control, carries most of the game.
- [Papers, Please](https://en.wikipedia.org/wiki/Papers,_Please) (2013): inspect and stamp. You compare documents and approve or deny, the same verbs as a border clerk.
- [Katamari Damacy](https://en.wikipedia.org/wiki/Katamari_Damacy) (2004): roll. Everything your sticky ball picks up changes what it can roll next.
- [Portal](https://en.wikipedia.org/wiki/Portal_%28video_game%29) (2007): place a portal. You shoot two connected holes, and walking, falling and momentum do the rest.

A useful test: if the best way to play is to use a verb less, the verb isn't pulling its weight. That turned out to be our problem.

## Step 3: Loops

A loop is a few verbs in an order that repeats, where each pass changes the next one. The verbs come first and the loop is built from them, never the other way round.
- [Don't Starve](https://en.wikipedia.org/wiki/Don%27t_Starve) (2013), gather → craft → use: gather twigs and flint, craft tools, use them to survive another night, then gather more.
- [Super Metroid](https://en.wikipedia.org/wiki/Super_Metroid) (1994), explore → overcome → discover: each upgrade you earn opens doors you passed an hour ago.
- [SpyParty](https://en.wikipedia.org/wiki/SpyParty) (early access, 2018), blend in → act → get away: the spy hides among computer-controlled party guests while doing missions, and the sniper watches for anyone moving wrong.
- [Slay the Spire](https://en.wikipedia.org/wiki/Slay_the_Spire) (2019), engage → fight → adapt: fight, take a card, and change how you'll fight the next one.

If you can't say your loop out loud in three or four words, you probably don't have one yet.

## Step 4: Tension

A loop with nothing at stake is a chore. Tension is the pressure that turns each pass into a decision.
- **Scarcity**, [Resident Evil](https://en.wikipedia.org/wiki/Resident_Evil_%281996_video_game%29) (1996): ammunition is limited, so every fight asks whether this enemy is worth the bullets.
- **Risk against reward**, [Spelunky](https://en.wikipedia.org/wiki/Spelunky) (2008): treasure, damsels and shops sit next to traps, and one more grab can end the run.
- **Opportunity cost**, [FTL: Faster Than Light](https://en.wikipedia.org/wiki/FTL:_Faster_Than_Light) (2012): scrap pays for weapons, repairs or crew, but never all three.
- **Coordination**, [Overcooked](https://en.wikipedia.org/wiki/Overcooked) (2016): the kitchen only works if the players split the jobs and stay out of each other's way.

## Step 5: Systems

A system is a rule set that runs whether or not the player is looking, and the useful ones report back: they show the player how the game currently reads them. You can't design that feedback until you know what the player does and repeats, so systems come after verbs and the loop. A system added to a weak loop gives clear feedback about a game that isn't fun.
- **Worker placement**, [Lords of Waterdeep](https://en.wikipedia.org/wiki/Lords_of_Waterdeep) (2012): putting an agent on a building claims it for the round, and the board shows who blocked whom.
- **Deck-building**, [Monster Train](https://en.wikipedia.org/wiki/Monster_Train) (2020): the deck you draft is the feedback. A run that goes badly shows you which cards you shouldn't have taken.
- **Visibility feedback**, [Thief: The Dark Project](https://en.wikipedia.org/wiki/Thief:_The_Dark_Project) (1998): a light gem on screen shows how visible you are, so stealth stops being a guess.

## Step 6: Progression, after the game is already fun

Progression is how the game changes as you keep playing. It is powerful, and that is the danger: it can hide a dull loop for hours. So build the loop and prove it's fun *without* progression first.
- **Vertical**, [Diablo II](https://en.wikipedia.org/wiki/Diablo_II) (2000): levels and loot make the character stronger every hour.
- **Mastery**, [Rocket League](https://en.wikipedia.org/wiki/Rocket_League) (2015): paid items are cosmetic and give no advantage. The progression is your own car control.
- **Reputation**, [Fallout: New Vegas](https://en.wikipedia.org/wiki/Fallout:_New_Vegas) (2010): what you did for or against each group changes who will deal with you and which quests stay open.
- **Economic**, [Stardew Valley](https://en.wikipedia.org/wiki/Stardew_Valley) (2016): each season's harvest pays for better tools, seeds and buildings, which make the next season's harvest bigger.
- **Difficulty escalation**, [Space Invaders](https://en.wikipedia.org/wiki/Space_Invaders) (1978): the fewer invaders are left, the faster they move and the faster the music goes.

The aim, whichever kind you pick, is to keep the challenge rising with the player's skill. This is the flow channel that Mihaly Csikszentmihalyi described, and her atlas draws it too: if the challenge gets ahead of the player's skill they're stressed, and if it falls behind they lose interest.

## Step 7: Playtest the experience, not the build

Liz's framing of this step sums up the whole path: there is the experience you meant to create, and there is the one players actually had. A playtest measures the gap between the two, and a passing test suite can't do that.
- [Halo 3](https://www.wired.com/2007/08/ff-halo-2/) (2007): in some of Microsoft's lab tests, a pop-up interrupted players every few minutes to rate how engaged, interested or frustrated they were.
- [Half-Life](https://en.wikipedia.org/wiki/Half-Life_%28video_game%29) (1998): designers sat in on playtests and watched without helping, then cut the parts that proved unenjoyable.
- [Baldur's Gate 3](https://en.wikipedia.org/wiki/Baldur%27s_Gate_3) (2023): the first act shipped in early access in 2020, three years before release, to collect player feedback.

## Worked example: Move Like a Bug

[Move Like a Bug](https://edgelesslab.com/play/move-like-a-bug/) is a small browser game we built and shipped this month. Here it is run through the seven steps, in the order we should have taken them and including the step we skipped.

**1. Experience.** We wanted the nervous thrill of getting away with something while being watched: thrill from the sensory family, with mischief from the transgressive one.

**2. Verbs, where version one broke.** You were one of 31 identical ants, carrying sugar along a trail to an exit on the right, and a computer hunter watched how the ants moved and got three guesses. The verbs were "move" and "blend in". The best way to blend in was to stay on the trail and drift right, so the winning strategy was to do almost nothing. The verb failed the test from Step 2. The hunter's reasoning was also invisible, so a loss felt random. Our first plan was a three-step tutorial. We dropped it, because explaining a game well doesn't help when the game has no decision in it.

**3. Loops.** Instead of a tutorial we built three small prototypes on the same engine, each with a different loop, and wrote down the decision the player makes every second:

| Prototype | Loop | Decision each second |
|---|---|---|
| A: you are the hunter | watch → judge → tap | is that the smuggler, or do I wait for more evidence? |
| B: keep the beat | march → copy → slip away | march on the beat, or step off it while the spotlight is away? |
| C: crumb run | leave cover → grab → return | leave the trail for a crumb now, or wait for cover? |

**4. Tension.** C won because it forces a move. There are three sugar crumbs off the trail, and a deadline. Staying hidden now costs you the round, so every trip off the trail is a risk-against-reward call. In 300 runs where our scripted player sent no input at all, it never won. The test suite fails if an idle player wins 5 or more of 100 fixed seeds.

**5. Systems.** We took B's spotlight and made it C's feedback system, our version of Thief's light gem. A suspicion meter rises the farther and longer you stray from the trail, and about five times faster when no other foraging ant is near you to provide cover. The hunter aims at the most suspicious ant and holds its aim for a full second before firing, so you can see a shot coming. A miss uses up one of its three shots and scatters the colony for a second and a half, which gives you a moment of cover. Every loss now has a visible cause.

**6. Progression.** We shipped none, on purpose. There are no unlocks, levels or upgrades. The two difficulty modes (below) are tuning, not progression. Step 6 says prove the loop first, and we're still doing that.

**7. Playtest.** We used two kinds of test, and they caught different things.

People caught what bots couldn't. After watching a recording of the crumb run, our first tester said it was "way better and more of an actual game." After playing the live build himself, he said it was "crazy hard."

Bots turned "crazy hard" into numbers we could fix. We wrote four scripted players: *casual* (a stand-in for a first-time player, which checks the screen twice a second and goes for the nearest crumb whenever it seems safe), *patient*, *greedy*, and *idle* as a control. We ran each on the same 300 courses, seeds 1000 to 1299. The shipped version let the casual player win 37.0% of the time. We set target bands before changing anything: casual 45 to 65%, patient 75 to 90%, greedy 10 to 35%, idle under 5%. The fix was one number. The new default mode, Chill, widens the crumb pickup radius from 2.4 to 4.5 world units, so you spend less time exposed off the trail. The original tuning stays available as Hunter mode.

| Bot (300 courses each) | Shipped / Hunter | Chill (default) | Target band |
|---|---:|---:|---|
| casual | 37.0% | 52.3% | 45 to 65% |
| patient | 59.3% | 83.3% | 75 to 90% |
| greedy | 21.0% | 31.7% | 10 to 35% |
| idle (control) | 0.0% | 0.0% | under 5% |

The game's test suite now checks the casual and idle bands on a fixed set of 100 seeds, so a later change can't quietly make the game unfair again.

## The lesson

The path is ordered for a reason, and we learned that by doing it backwards. We had verbs before we had an experience, and a system (the hunter) before we had a loop. When it didn't work we reached for a tutorial, which isn't on the path at all. Three things would have saved us a week:

1. **Name the decision.** For each prototype, write one sentence about what the player decides every second. If the honest answer is "nothing", stop and fix the verbs.
2. **Prototype loops, not explanations.** Three rough loops on one engine cost less than one polished tutorial, and they answer the real question.
3. **Set the bands before you tune.** Decide what "fair" means as numbers, including a control that should almost never win, and only then touch the difficulty. Then let people tell you whether it's fun. A bot can't.

## What we measured, and what we didn't

- Every win rate above comes from scripted players on fixed seeds (1000 to 1299). The bands hold on that set, not on every set: on seeds 0 to 299 the same build gives casual 69.3% and greedy 50.7% in Chill, both above their bands. So the tuning is probably still a little generous, and we haven't measured a human first-play win rate.
- Our check that new players understand the screen was three screenshot-only passes by AI models from a single model family, all correct. That is not a human test and not a timed one.
- The two human reactions quoted here come from one person.
- Liz names nine families of fun. Her public material we could find names four. We left the other five out rather than guess.
