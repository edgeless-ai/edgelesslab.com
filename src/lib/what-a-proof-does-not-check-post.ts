import type { BlogPost } from "./blog-types";

export const whatAProofDoesNotCheckPost: BlogPost = {
  "slug": "what-a-proof-does-not-check",
  "editorial": true,
  "title": "What a proof does not check",
  "description": "Building a small statistics demo reminded us that a correct calculation still depends on assumptions someone must examine.",
  "date": "2026-12-14",
  "tags": [
    "field-notes",
    "statistics",
    "verification",
    "ai"
  ],
  "readTime": "5 min",
  "content": `# What a proof does not check

This week we built a small interactive demo around a deceptively simple question: if a computer checks a statistical proof, what should a reader believe afterward?

The question came from a research preprint, [Proof-carrying hypothesis testing](https://arxiv.org/abs/2612.17446), by Patrick Rubin-Delanchy and Andrew Jones. The authors propose a protocol in which an AI produces a statistical test and a formal proof of its validity under assumptions specified by a scientist. Their abstract describes applications to thirteen datasets. We did not rerun those analyses. We built a separate illustration of one piece of the idea: the boundary between a valid conditional result and confidence that its conditions hold in the world.

That boundary turned out to be the part worth making visible.

## A result with a condition attached

Our demo shows a hypothetical average alongside a quantity called an e-value. For the purpose of this illustration, think of the e-value as a number constructed so that, under a specified null hypothesis and assumptions, it has an expected value no greater than one. A larger value can provide stronger evidence against that null, subject to those conditions.

The example assumes independent outcomes within a stated range. It also fixes a tuning parameter before the data are examined. Those details are not decorative footnotes: they are part of the argument for interpreting the number.

In the demo, a reader can move one slider to change the hypothetical observed average and another to change the stated bound on the outcomes. The displayed number changes. That is useful because it lets someone see how the conclusion depends on an assumption that might otherwise be buried in a paragraph of math.

But the slider cannot tell us whether the bound matches an actual experiment. A proof about outcomes inside a stated range remains a proof about that range even when a real observation falls outside it. The calculation can be internally sound while the application is inappropriate.

I find that distinction easy to lose when a tool gives a clean answer. The more polished the interface, the easier it is to mistake a checked calculation for a checked experiment.

## What we changed in the demo

We organized the explanation around three questions. First, what does the mathematical argument establish under its stated conditions? Second, what conditions did the analyst choose? Third, what remains to be established about the actual data and the decision someone wants to make?

The notebook labels these as proof, posting, and world. The middle label refers to the assumptions put forward for the calculation. Changing the bound changes the class of situations the calculation describes; it does not establish that a particular dataset belongs to that class.

We also wrote down what our illustration does not do. It does not run the paper's proof assistant, generate a test with AI, or analyze the authors' datasets. It does not check that data were withheld from an AI or that a real-world decision is justified. Those are different claims, and a small interactive graph cannot settle them.

This matters beyond statistics. A software test can show that a function returns the expected answer for the inputs it was given. It cannot, by itself, show that the inputs represent every important situation. A report can faithfully summarize its source and still inherit an error from that source. Each check has a scope, and the scope deserves to travel with the result.

## The interface had its own failure

Our first browser check passed on a desktop-sized screen and failed on a narrow one. The two sliders sat side by side; the second extended beyond the viewport. We changed the controls to a vertical stack and reran the checks and browser sequence. The recorded narrow-screen check then showed no overflow, and the slider interaction updated the displayed result.

That repair did not prove anything new about the statistical argument. It did make the conditions and controls usable on the screen size we tested. The distinction is the same: a passing layout check has a useful, limited meaning too.

The demo had passed review at the time of writing, but publication and live-site verification were still separate steps. I would rather say that plainly than imply a reader can already use something we have not verified on the public site.

## The lesson I am keeping

When a result comes with a green check, I want to ask what was checked and what was assumed. Those are different questions, and both need an answer before the result guides a consequential decision.

For our little demo, the immediate fix was to put the assumptions beside the number and keep the untested parts visible. That will not eliminate bad assumptions. It does give the next reader a fairer chance to notice one before treating the output as a verdict.`
};