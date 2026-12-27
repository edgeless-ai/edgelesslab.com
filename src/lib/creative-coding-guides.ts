import type { BlogPost } from "./blog-types";

// Recovered from the unpublished 053154c1e drafts. Claims are limited to
// inspectable site artifacts; the original unverified outcomes are omitted.
export const creativeCodingGuides: BlogPost[] = [
  {
    slug: "creative-coding-tutorials-approach",
    title: "Creative Coding Tutorials: Start With a Constraint",
    description: "A practical route through Edgeless Lab's browser experiments: choose a constraint, change one variable, and inspect the output.",
    date: "2026-12-27",
    tags: ["Creative Coding", "Generative Art", "Tutorial"],
    readTime: "3 min",
    editorial: true,
    content: `
# Creative Coding Tutorials: Start With a Constraint

A creative coding tutorial is more useful when it leaves you with a question you can test, not just an image you can reproduce. Start with a constraint: a limited palette, a fixed seed, a particular interaction, or the paths a physical pen could draw.

The Lab has browser experiments you can use for that exercise. This is a reading and practice route through existing work, not a course with measured student outcomes.

## Pick one system

Open [Total Serialism](/total-serialism/app/). Choose a generator and make a first image before changing its controls. Save the settings or seed when the selected tool exposes them. Different generators have different controls and export options; do not assume every page supports the same formats.

Now choose one question. What happens to empty space when density increases? Does a shorter path change the texture? Which parameter changes structure rather than merely color?

Keep the other controls fixed. Make a second version and compare it with the first. A written observation — even “I cannot tell these apart” — is more useful than a folder of unexplained screenshots.

## Learn interaction separately from geometry

[Scroll-Chromatic Excavation](/creative-demos/scroll-chromatic-excavation/) uses scrolling and small agents to reveal and erase text. It is a different kind of lesson: the input is part of the composition.

Try a slow scroll, then a faster one. Look for the relationship between the gesture and the revealed surface. Use the control panel to investigate the behavior rather than treating the initial view as the finished piece.

For an audio-driven example, the [Chladni Visualizer](/lab/chladni-visualizer) documents a browser preview built around standing-wave imagery. Its controls and export path are separate from those of the text experiment. Comparing the two is an exercise in input mapping, not proof that they share a renderer.

## Separate a screen result from a physical result

The [pen-plotter journal](/pen-plotter/) provides a useful next question: what survives when the medium becomes lines on paper? Read its method and inspect the specimens before trying to optimize your own output.

A convincing preview is not evidence that a pen has drawn it successfully. Keep a note of what you inspected on screen and what you actually tested on a machine. That distinction matters more than a large generator count.

## A small finish line

End the exercise with two versions, the settings you changed, one observation, and one remaining uncertainty. If you ask an AI tool for feedback, treat its response as a suggestion to test, not as a grade proving the work is good.

Next: [preparing generative art for a pen plotter](/blog/generative-art-pen-plotter-process), or browse the [Lab](/lab) for another system to inspect.
`.trim(),
  },
  {
    slug: "generative-art-pen-plotter-process",
    title: "Generative Art With a Pen Plotter: Inspect Before You Ink",
    description: "A preparation checklist for moving from browser-generated paths toward a physical plot, with clear limits on what a preview proves.",
    date: "2026-12-27",
    tags: ["Generative Art", "Pen Plotter", "SVG", "Creative Coding"],
    readTime: "3 min",
    editorial: true,
    content: `
# Generative Art With a Pen Plotter: Inspect Before You Ink

A pen plotter turns movement into marks. Unlike a screen renderer, it cannot conceal a repeated stroke by painting the same pixels again. A dense drawing can mean more ink, more time, or paper that cannot absorb another pass.

The Lab's [pen-plotter journal](/pen-plotter/) publishes a method discussion and specimen catalog. [Total Serialism](/total-serialism/app/) provides browser-based algorithm experiments. These are starting points for inspection, not a guarantee that every generated image has been physically plotted.

## Choose a path-based starting point

Pick a generator whose output you can inspect as lines. A shaded raster preview may look like a line drawing while containing no vector paths. Check the particular generator's export controls rather than assuming that an image download is an SVG.

Flow fields, subdivisions, and tiled patterns are useful families to investigate because their geometry can be expressed as paths. That does not make every implementation plotter-ready: fills, duplicate boundaries, and disconnected marks still need attention.

## Inspect the exported file

Before sending anything to hardware, open the export in a vector editor or the viewer supplied with your plotting software. Check these properties:

- **Scale and margins:** does the drawing fit the actual paper and drawing area?
- **Strokes and fills:** are visible regions represented by the paths you intend to draw?
- **Duplicates:** are shared edges drawn twice?
- **Travel:** how often must the pen lift and cross empty space?
- **Layers:** can you keep pen colors or passes separate?

A stroke-width setting in an SVG affects its preview. It does not change the physical nib. Likewise, a bounding box alone does not establish safe travel limits for your machine.

## Make a small physical test

Start with a sparse crop or reduced example on the intended paper. Check skipping, bleed, retraced lines, and margins. Adjust one setting at a time and retain the test file alongside your notes.

There is no universal speed, density percentage, or paper-and-pen combination established by this guide. Those choices depend on the machine and materials. A successful screen export and a successful physical test are separate milestones.

## Use the journal as a reference, not a certificate

The [published catalog](/pen-plotter/addendum.html) is useful for comparing variation and visual density. The journal's scoring discussion can prompt questions about a candidate, but a ranking is not a hardware test. Do not infer a physical plot count from the number of digital specimens.

A useful record for each attempt includes the generator, settings, export, paper, pen, machine settings, and what actually happened. If you have only inspected the preview, write “preview inspected.” If you have plotted a sample, describe that sample rather than claiming the entire generator is validated.

For a practice sequence before exporting, see [Creative Coding Tutorials: Start With a Constraint](/blog/creative-coding-tutorials-approach).
`.trim(),
  },
  {
    slug: "touchdesigner-generative-art-pipeline",
    title: "TouchDesigner Generative Art: Browser References, Not a TOX Download",
    description: "What the Lab's Chladni and chromatic experiments actually implement, and what remains unverified in a TouchDesigner port.",
    date: "2026-12-27",
    tags: ["TouchDesigner", "Generative Art", "Creative Coding"],
    readTime: "3 min",
    editorial: true,
    content: `
# TouchDesigner Generative Art: Browser References, Not a TOX Download

If you came here looking for a TouchDesigner generative art component, the important boundary is simple: this post does not provide a TOX download or a tested TouchDesigner network. The Lab's Chladni and chromatic examples linked below are browser artifacts, not demonstrations of a shipped TouchDesigner pipeline.

They can still be useful visual references. The useful comparison is between input, state, rendering, and export — not a claim that an effect has already been ported between tools.

## Reference one: Chladni imagery

The [Chladni Visualizer](/lab/chladni-visualizer) pairs an interactive browser preview with a description of its rendering work. The browser artifact uses Canvas and Web Audio. It offers audio input, presets, title text, and frame or clip export.

Inspect the [browser visualizer](/chladni-visualizer/) and compare its controls with the resulting pattern. The [implementation note](/blog/chladni-waveform-visualizer) explains the separate audio-analysis and rendering work.

Standing-wave imagery is not the same as a calibrated physical plate simulation. A parameter that makes a pleasing pattern should not be presented as a measured material resonance without evidence connecting the model to that plate.

## Reference two: chromatic excavation

[Scroll-Chromatic Excavation](/creative-demos/scroll-chromatic-excavation/) is a p5.js text experiment. Small agents reveal and erase a surface, and scrolling supplies interaction. Its [companion post](/blog/scroll-chromatic-excavation) describes that behavior.

This is not the downloadable GPU particle network or depth-camera installation that a component tutorial might promise. Treat the live page as an inspectable example of a gesture changing a visual system.

## Before calling something a port

For a TouchDesigner adaptation, first write down which behavior you intend to preserve. Is the target the same nodal structure, the same input mapping, or simply a similar appearance? Those are different goals.

A proposed adaptation would need its own working network, parameter definitions, input handling, and export tests. Compare a fixed input and a fixed state across the source and adaptation. Then test interaction separately. Similar screenshots alone would not show that the behavior matches.

No frame-rate, projector, camera, or plotter result is established here for TouchDesigner. Those checks remain work for an actual implementation.

## Keep the export boundary visible

A captured frame is a raster image. Turning it into paths for a pen plotter is a separate operation, and a successful image export does not prove that vector extraction or hardware output works.

For that next stage, read [Inspect Before You Ink](/blog/generative-art-pen-plotter-process). To explore the existing artifacts first, return to the [Lab](/lab). The honest starting point is the code and behavior that exist, with the unbuilt bridge clearly labeled.
`.trim(),
  },
];
