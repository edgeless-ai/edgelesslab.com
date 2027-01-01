import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadMarimoDemos, marimoDemos, publishedMarimoDemos, MARIMO_ENTRIES_DIR, type MarimoDemo } from "../marimo-demos";
import { validateMarimoCatalog } from "../marimo-gallery-contract";

const fixture = (slug = "test-notebook"): MarimoDemo => ({
  slug, title: "Test notebook", description: "Fixture only, never published.",
  category: "Research", tags: ["test"],
  published_url: `https://marimo.edgelesslab.com/${slug}/`,
});

describe("published marimo gallery", () => {
  it("never publishes a gallery card for a slug that only has a catalog fallback", () => {
    // A catalog.fallbacks slug has no bundle mount: its URL returns HTTP 200 with
    // the root SPA (another notebook). Such a card must stay withdrawn until a
    // real `sources` mount replaces the fallback (t_2fe6e99e).
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    const fallbackSlugs = Object.keys(catalog.fallbacks);
    const mounted = new Set(catalog.sources.map((s: { mount: string }) => s.mount));
    expect(fallbackSlugs.filter(slug => mounted.has(slug))).toEqual([]);
    expect(publishedMarimoDemos.filter(d => fallbackSlugs.includes(d.slug)).map(d => d.slug)).toEqual([]);
    for (const slug of [
      "2606.04781-pass-semantics",
      "2609.04379-tsne-symmetry-sectors", "2609.27051-anytime-valid-referee", "2610.40221-dissipation-plateau",
    ]) {
      expect(publishedMarimoDemos.find(d => d.slug === slug)).toBeUndefined();
    }
  });

  it("pins the exact live-witnessed CARE-LoRA mechanism bundle", () => {
    const slug = "2607.11940-care-lora";
    expect(publishedMarimoDemos.find(d => d.slug === slug)).toMatchObject({
      title: "CARE-LoRA: memory saved versus signal retained",
      category: "Research",
      description: "Vary adapter rank and inspect CARE-LoRA's exact activation-storage ratio alongside reconstructable signal in a seeded mechanism illustration.",
      tags: ["lora", "peft", "activation-memory", "low-rank", "synthetic-mechanism"],
      published_url: `https://marimo.edgelesslab.com/${slug}/`,
    });
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 760, mount: slug, path: `${slug}/site`, root: "outputs",
      sha256: "47f06c9e1fe493bc4b3c5bc8ebae5b8adb2f80bd74260aff1bf9d4596734c814",
    }]);
    expect(catalog.redirects).toContain(`/${slug}/assets/* /2607.06560-vision-unified-generation/assets/:splat 200\n`);
  });

  it("registers live-verified skill interaction review surface with exact frozen bundle", () => {
    const slug = "2609.30383-skill-interaction-surface";
    const entry = publishedMarimoDemos.find(d => d.slug === slug);
    expect(entry).toMatchObject({
      title: "Skill Interaction Review Surface",
      category: "Research",
      published_url: `https://marimo.edgelesslab.com/${slug}/`,
      tags: ["agent-security", "skill-systems", "interaction-testing", "combinatorics"],
    });
    expect(entry?.description).toContain("without exposing attack payloads");
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 759, mount: slug, path: `${slug}/site`, root: "outputs",
      sha256: "2cf251d3fa97ce4579b95056b76e8e8f4cfe8508ab53312f650254a81f702c2c",
    }]);
    expect(catalog.redirects).toContain(`/${slug}/assets/* /2607.06560-vision-unified-generation/assets/:splat 200\n`);
  });
  it("registers live-verified language drift reward frontier with the exact frozen bundle", () => {
    const slug = "2610.02015-language-drift-frontier";
    const entry = publishedMarimoDemos.find(d => d.slug === slug);
    expect(entry).toMatchObject({
      title: "Language Drift Reward Frontier",
      category: "Research",
      published_url: `https://marimo.edgelesslab.com/${slug}/`,
      tags: ["RLVR", "language-drift", "chain-of-thought", "monitorability", "KL-divergence"],
    });
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 759, mount: slug, path: `${slug}/site`, root: "outputs",
      sha256: "9e8437ffcf51e39c3acf22196f90971ac5e801b8e6aeb9df26087a82ac754ed1",
    }]);
    expect(catalog.redirects).toContain(`/${slug}/assets/* /2607.06560-vision-unified-generation/assets/:splat 200\n`);
  });
  it("registers live-verified authority diff gate with the exact frozen bundle", () => {
    const slug = "2612.03914-authority-diff-gate";
    const entry = publishedMarimoDemos.find(d => d.slug === slug);
    expect(entry).toMatchObject({
      title: "Put an Authority Diff Between a Draft and Its Effects",
      category: "Research",
      published_url: `https://marimo.edgelesslab.com/${slug}/`,
      tags: ["ai-evaluation", "instruction-following", "authority", "evidence-gating", "contracts"],
    });
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 759, mount: slug, path: `${slug}/site`, root: "outputs",
      sha256: "9d3eb4f79d8fbe8f5bd90f8aca2d951780918204c5c460c19ceeea3fc2cd9cb3",
    }]);
    expect(catalog.redirects).toContain(`/${slug}/assets/* /2607.06560-vision-unified-generation/assets/:splat 200\n`);
  });
  it("registers live-verified Docling snapshot frontier with the exact frozen bundle", () => {
    const slug = "2611.37727-docling-snapshot-frontier";
    const entry = publishedMarimoDemos.find(d => d.slug === slug);
    expect(entry).toMatchObject({
      title: "A benchmark frontier is only as stable as its snapshot",
      category: "AI evaluation",
      published_url: `https://marimo.edgelesslab.com/${slug}/`,
      tags: ["document-ai", "benchmarks", "pareto-frontier", "reproducibility", "artifact-custody"],
    });
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 759, mount: slug, path: `${slug}/site`, root: "outputs",
      sha256: "5f32f3abdd9daa8a8c8b1ba60aa74143f84d2041e88dd8cffeb8dfa0a6efc2fa",
    }]);
    expect(catalog.redirects).toContain(`/${slug}/assets/* /2607.06560-vision-unified-generation/assets/:splat 200\n`);
  });
  it("registers live-verified RefusalBench calibration with its exact approved bundle", () => {
    const slug = "2605.21545-refusalbench-calibration";
    const entry = publishedMarimoDemos.find(d => d.slug === slug);
    expect(entry?.title).toBe("Same Refusal Rate, Opposite Safety Calibration");
    expect(entry?.published_url).toBe(`https://marimo.edgelesslab.com/${slug}/`);
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 759, mount: slug, path: `${slug}/site`, root: "outputs",
      sha256: "f118bbf944be06796497c728bca4f41c491864502e562b1055aa8faa783d9a74",
    }]);
  });
  it("pins the live-verified Borwein reconstruction instead of the SPA fallback", () => {
    const slug = "borwein-falsifier";
    const entry = publishedMarimoDemos.find(d => d.slug === slug);
    expect(entry?.published_url).toBe(`https://marimo.edgelesslab.com/${slug}/`);
    expect(entry?.description).toContain("not numerical quadrature or a new proof");
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 710, mount: slug, path: `public/marimo/${slug}`, root: "repository",
      sha256: "3f688c81cd325cc9757c116618773a691bf0a57f4a2a07c6c5f2b0e04df3bdec",
    }]);

  });
  it("pins the critic-approved LIFT scoped-constraints sensitivity bundle", () => {
    const slug = "2610.28819-lift-scoped-constraints";
    expect(marimoDemos.find(d => d.slug === slug)).toMatchObject({
      title: "LIFT: Reward Design Under Scoped Constraints", category: "Research",
      published_url: "https://marimo.edgelesslab.com/2610.28819-lift-scoped-constraints/",
      tags: ["instruction-following", "reward-hacking", "evaluation", "post-training", "synthetic-sensitivity"],
    });
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 759, mount: slug, path: `${slug}/site`, root: "outputs",
      sha256: "2acd40b92125beb6e946ae8581224dac8d07be5c6f3f70c350e8572e908d3b73",
    }]);
  });

  it("pins the critic-approved DCA arithmetic sensitivity bundle", () => {
    const slug = "2502.06785-dca-time-to-target";
    const entry = marimoDemos.find(d => d.slug === slug);
    expect(entry?.title).toBe("DCA: When Fewer Batches Beat Slower Batches");
    expect(publishedMarimoDemos.find(d => d.slug === slug)?.published_url).toBe(`https://marimo.edgelesslab.com/${slug}/`);
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 759, mount: slug, path: `${slug}/site`, root: "outputs",
      sha256: "fee168e92040fe432d39afc53852d053d82d6dbfff421aa3a42dd088c4d8af45",
    }]);
  });
  it("pins the critic-approved SRQ reconstruction instead of its legacy fallback", () => {
    const slug = "2610.20838-srq-endpoint-weight";
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((source: { mount: string }) => source.mount === slug)).toEqual([{
      files: 710, mount: slug, path: `public/marimo/${slug}`, root: "repository",
      sha256: "22891061f41fdfa09545f41d5596aa97be08a07ab3be38e5f09013fedcf95895",
    }]);

    // The already-deployed sibling must survive the full-project upload.
    expect(catalog.sources.find((source: { mount: string }) => source.mount === "2611.05665-construct-mixture-rank")).toMatchObject({
      files: 483, sha256: "336f1f2099ec22e8cdb5c1c2bcc6e569cfabb60d1163475b714d867026b5846c",
    });
  });
  it("registers the exact-witnessed Harmonica speed frontier with its RTX 4090 qualification", () => {
    const entry = marimoDemos.find(d => d.slug === "2609.04640-harmonica-speed-frontier");
    expect(entry?.title).toBe("Harmonica: Quality-Qualified Speed Frontier");
    expect(entry?.published_url).toBe("https://marimo.edgelesslab.com/2609.04640-harmonica-speed-frontier/");
    expect(entry?.description).toBe("Raise a minimum RTX 4090 inference-speed requirement and see which selected transcription model leads on an eight-set mean frame-F1 recomputation.");
    expect(entry?.tags).toContain("evidence-boundaries");
    expect(publishedMarimoDemos).toContain(entry);
  });
  it("registers Ready Cohorts only after exact live deadline-packing verification", () => {
    const entry = marimoDemos.find(d => d.slug === "2608.12123-ready-cohort-packing");
    expect(entry).toEqual({
      "slug": "2608.12123-ready-cohort-packing",
      "title": "Ready Cohorts: Deadline-Aware Packing",
      "description": "Pack same-route control events by launch deadlines and compare fixed-window eligibility, the exact offline opportunity, and a local upper bound.",
      "category": "Research",
      "tags": [
        "agent-systems",
        "gpu-scheduling",
        "dynamic-programming",
        "deadline-packing"
      ],
      "published_url": "https://marimo.edgelesslab.com/2608.12123-ready-cohort-packing/"
    });
    expect(publishedMarimoDemos).toContain(entry);
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.sources.find((source: { mount: string }) => source.mount === entry?.slug)).toMatchObject({
      files: 759, path: "2608.12123-ready-cohort-packing/site",
      sha256: "eb6c2d1401ca3feefb21d4d2b3088b9869c3b6591d7b9762eceae31d2f28697e",
    });
  });
  it("lists DistillGuard after independent live reactive verification", () => {
    const entry = marimoDemos.find(d => d.slug === "2603.07835-distillguard-damage-budget");
    expect(entry?.description).toContain("not broad distillation resistance or a model rerun");
    expect(entry?.published_url).toBe('https://edgelesslab.com/marimo/2603.07835-distillguard-damage-budget/')
    expect(publishedMarimoDemos).toContain(entry)
  });
  it("registers the exact-witnessed avatar stage timeline without claiming measured latency", () => {
    const entry = marimoDemos.find(d => d.slug === "2602.07449-avatar-stage-timeline");
    expect(entry?.title).toBe("Avatar Latency Needs a Stage Timeline");
    expect(entry?.published_url).toBe("https://marimo.edgelesslab.com/2602.07449-avatar-stage-timeline/");
    expect(entry?.description).toContain("Separate steady-state video throughput from first speech and first displayed frame");
    expect(entry?.tags).toContain("evidence-boundaries");
    expect(publishedMarimoDemos).toContain(entry);
  });
  it("registers the live ProvenanceGuard queue with its fixed-rate extrapolation boundary", () => {
    const entry = marimoDemos.find(d => d.slug === "2606.18037-provenanceguard-policy");
    expect(entry?.title).toBe("ProvenanceGuard: The Fail-Closed Queue");
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.sources.find((source: { mount: string }) => source.mount === entry?.slug)).toMatchObject({
      files: 710,
      path: "2606.18037-provenanceguard-policy-legend-fix/site",
      sha256: "1d9139009c0c2a43d50c22ae559f83b7dc6f83b5bfd92f85ef6046cfe88993e3",
    });
    expect(entry?.published_url).toBe("https://marimo.edgelesslab.com/2606.18037-provenanceguard-policy/");
    expect(entry?.description).toContain("Derived sensitivity analysis under fixed rates only");
    expect(entry?.description).toContain("no model rerun, transfer validation, medical or production readiness claim");
    expect(entry?.tags).toContain("policy-sensitivity");
    expect(publishedMarimoDemos).toContain(entry);
  });
  it("registers the live reasoning-energy sensitivity without implying measured GPU energy", () => {
    const entry = marimoDemos.find(d => d.slug === "2609.05512-reasoning-energy-paradox");
    expect(entry?.published_url).toBe("https://marimo.edgelesslab.com/2609.05512-reasoning-energy-paradox/");
    expect(entry?.description).toContain("Hypothetical duration sensitivity only");
    expect(entry?.description).toContain("no model inference, benchmark replay or GPU energy measurement");
    expect(publishedMarimoDemos).toContain(entry);
  });
  it("publishes the exact-witnessed calibrated judge illustration with its synthetic-model boundary", () => {
    const entry = marimoDemos.find(d => d.slug === "2609.35815-calibrated-judge-inference");
    expect(entry?.title).toBe("LLM-Judge False-Confidence Frontier");
    expect(entry?.category).toBe("Research");
    expect(entry?.description).toContain("Analyst-authored Gaussian sensitivity model only");
    expect(entry?.description).toContain("No evalstats/PPI execution");
    expect(entry?.published_url).toBe("https://marimo.edgelesslab.com/2609.35815-calibrated-judge-inference/");
    expect(publishedMarimoDemos).toContain(entry);
  });
  it("registers QPRU only after live formula and fixed-uncertainty verification", () => {
    const notebook = marimoDemos.find((demo) => demo.slug === "2609.04354-qpru-evidence-frontier");
    expect(notebook).toEqual({
      slug: "2609.04354-qpru-evidence-frontier",
      title: "QPRU: Parameter Savings Are Not Quantum Advantage",
      description: "Recompute QPRU parameter-count formulas beside published AAPL uncertainty, while keeping architecture savings separate from unproven accuracy, speed, and quantum-advantage claims.",
      category: "Research",
      tags: ["quantum-ml", "time-series", "parameter-counts", "uncertainty", "evidence-boundaries"],
      published_url: "https://edgelesslab.com/marimo/2609.04354-qpru-evidence-frontier/",
    });
    expect(publishedMarimoDemos).toContain(notebook);
  });
  it("registers the unified vision backbone duplication notebook after live verification", () => {
    const notebook = marimoDemos.find((demo) => demo.slug === "2607.06560-vision-unified-generation");

    expect(notebook).toMatchObject({
      title: "Unified Vision: The Backbone Duplication Ledger",
      description: "Explore how one shared 7B vision interface changes normalized backbone inventory as the represented task portfolio grows.",
      category: "Research",
      tags: ["computer-vision", "multimodal-generation", "model-architecture", "systems-accounting", "evidence-boundaries"],
      published_url: "https://marimo.edgelesslab.com/2607.06560-vision-unified-generation/",
    });
    expect(publishedMarimoDemos).toContain(notebook);
  });
  it("registers the verified trigger-boundary demo without overstating probe success", () => {
    const entry = marimoDemos.find(d => d.slug === "2401.05566-adversarial-training-blind-spot");
    expect(entry?.title).toBe("When Red-Teaming Teaches the Trigger Boundary");
    expect(entry?.category).toBe("AI evaluation");
    expect(entry?.tags).toEqual(["ai-safety", "red-teaming", "backdoors", "evaluation", "distribution-shift"]);
    expect(entry?.description).toBe("Reproduce Sleeper Agents Figure 3b aggregate response rates and explore why narrow probe success does not establish removal of a held-out trigger-conditioned policy.");
    expect(entry?.published_url).toBe("https://marimo.edgelesslab.com/2401.05566-adversarial-training-blind-spot/");
    expect(Object.keys(entry ?? {}).sort()).toEqual([
      "title", "slug", "description", "category", "tags", "published_url",
    ].sort());
    expect(publishedMarimoDemos).toContainEqual(entry);
  });

  it("registers the live maintainer-flagged sample with selection and inference boundaries", () => {
    const entry = marimoDemos.find(d => d.slug === "2611.15159-slop-sample-boundary");
    expect(entry?.title).toBe("Maintainer-Flagged PRs: Selection Before Inference");
    expect(entry?.published_url).toBe("https://marimo.edgelesslab.com/2611.15159-slop-sample-boundary/");
    expect(entry?.category).toBe("Research");
    expect(entry?.tags).toEqual(["open-source", "ai-coding", "software-engineering", "dataset-audit", "evidence-boundaries"]);
    expect(entry?.description).toContain("measured precision separate from unknown recall and causal claims");
    expect(Object.keys(entry ?? {}).sort()).toEqual([
      "title", "slug", "description", "category", "tags", "published_url",
    ].sort());
    expect(publishedMarimoDemos).toContainEqual(entry);
  });

  it("registers the frozen tail-release illustration with its explicit evidence boundary", () => {
    const entry = marimoDemos.find(d => d.slug === "2609.10964-tail-aware-release");
    expect(entry?.published_url).toBe("https://marimo.edgelesslab.com/2609.10964-tail-aware-release/");
    expect(entry?.title).toBe("Ready Is Not Released: Preserving Scheduling Choice");
    expect(entry?.description).toContain("Deterministic six-turn mechanism illustration");
    expect(entry?.description).toContain("no mean-CVaR estimator, adaptive queue-pressure controller, trace replay");
    expect(entry?.description).toContain("author-reported, not demo outputs");
    expect(Object.keys(entry ?? {}).sort()).toEqual([
      "title", "slug", "description", "category", "tags", "published_url",
    ].sort());
    expect(publishedMarimoDemos).toContainEqual(entry);
  });

  it("matches an independently validated raw catalog without a second hand-maintained list", () => {
    expect(publishedMarimoDemos).toEqual(validateMarimoCatalog(marimoDemos));
    expect(marimoDemos.some((demo) => demo.published_url == null)).toBe(true);
  });

  it("accepts another legitimate publication, any category and source order without updating totals", () => {
    const before = validateMarimoCatalog(marimoDemos);
    const added = { ...fixture("regression-addition"), category: "Finance/GPU" as const };
    const after = validateMarimoCatalog([added, ...marimoDemos]);
    expect(after).toEqual([added, ...before]);
    expect(after).toHaveLength(before.length + 1);
  });

  it("does not infer URLs for missing/null unverified entries or leak them into publication expectations", () => {
    const verified = fixture();
    const draft = { ...fixture("unverified"), published_url: undefined };
    const legacy = { ...fixture("legacy"), published_url: null };
    expect(validateMarimoCatalog([verified, draft, legacy])).toEqual([verified]);
    expect(() => validateMarimoCatalog([draft, legacy])).toThrow(/must not be empty/);
    expect(() => validateMarimoCatalog([])).toThrow(/must not be empty/);
  });

  it.each([
    "", " ", "not-a-url", "javascript:alert(1)",
    "http://marimo.edgelesslab.com/test-notebook/",
    "https://evil.example/test-notebook/",
    "https://marimo.edgelesslab.com/other-notebook/",
    "https://marimo.edgelesslab.com/test-notebook",
    "https://marimo.edgelesslab.com/test-notebook/?draft=true",
    "https://marimo.edgelesslab.com/test-notebook/#draft",
    "https://marimo.edgelesslab.com@evil.example/test-notebook/",
    "http://edgelesslab.com/marimo/test-notebook/",
    "https://edgelesslab.com/test-notebook/",
    "https://edgelesslab.com/marimo/other-notebook/",
    "https://edgelesslab.com/marimo/test-notebook",
    "https://edgelesslab.com/marimo/test-notebook/?draft=true",
    "https://edgelesslab.com/marimo/test-notebook/#draft",
    "https://user:pass@edgelesslab.com/marimo/test-notebook/",
    "https://edgelesslab.com.evil.example/marimo/test-notebook/",
    "https://edgelesslab.com:443/marimo/test-notebook/",
    "https://edgelesslab.com/marimo/../marimo/test-notebook/",
    "https://edgelesslab.com/marimo/%74est-notebook/",
    "https://edgelesslab.com/marimo/test-notebook/extra/",
  ])("rejects invalid or noncanonical publication URL %j", (published_url) => {
    expect(() => validateMarimoCatalog([{ ...fixture(), published_url }])).toThrow(/Invalid publication URL/);
  });

  it.each([
    "https://marimo.edgelesslab.com/test-notebook/",
    "https://edgelesslab.com/marimo/test-notebook/",
  ])("accepts the exact canonical publication URL %j", (published_url) => {
    const demo = { ...fixture(), published_url };
    expect(validateMarimoCatalog([demo])).toEqual([demo]);
  });

  it("registers SpecOpt on the live primary-domain bundle without private metadata", () => {
    const entry = marimoDemos.find(d => d.slug === "2609.21165-specopt-admission-noise");
    expect(entry?.published_url).toBe("https://edgelesslab.com/marimo/2609.21165-specopt-admission-noise/");
    expect(entry?.title).toBe("SpecOpt: Noise at the Admission Gate");
    expect(entry?.category).toBe("Research");
    expect(entry?.tags).toContain("selection-bias");
    expect(entry?.description).toContain("synthetic");
    expect(entry?.description).toContain("clinical claim");
    expect(Object.keys(entry ?? {}).sort()).toEqual([
      "title", "slug", "description", "category", "tags", "published_url",
    ].sort());
    expect(publishedMarimoDemos).toContainEqual(entry);
  });

  it("rejects duplicate slugs and duplicate URLs rather than counting them twice", () => {
    expect(() => validateMarimoCatalog([fixture(), fixture()])).toThrow(/Duplicate notebook slug/);
    expect(() => validateMarimoCatalog([fixture(), { ...fixture("other"), published_url: fixture().published_url }])).toThrow(/Duplicate publication URL/);
  });

  it.each([
    { slug: "../escape" }, { title: " " }, { description: "" },
    { tags: [] }, { tags: [" "] }, { category: "Unknown" },
  ])("rejects malformed catalog metadata %j", (bad) => {
    expect(() => validateMarimoCatalog([{ ...fixture(), ...bad } as MarimoDemo])).toThrow(/Invalid notebook/);
  });

  it("uses the published collection for cards, count, tags and structured data", () => {
    const source = readFileSync(new URL("../../app/lab/marimo/page.tsx", import.meta.url), "utf8");
    expect(source).not.toMatch(/\bmarimoDemos\b/);
    expect(source).not.toContain("https://edgelesslab.com/marimo/");
    expect(source).toContain("publishedMarimoDemos.flatMap");
    expect(source).toContain("publishedMarimoDemos.filter");
    expect(source).toContain("numberOfItems: publishedMarimoDemos.length");
    expect(source).toContain("itemListElement: publishedMarimoDemos.map");
    expect(source).toContain("{publishedMarimoDemos.length} published notebooks");
    expect(source).toContain("href={demo.published_url}");
    expect(source).toContain("url: demo.published_url");
  });

  it("registers the TRILOGUE known-source ceiling after live control verification", () => {
    const entry = marimoDemos.find(d => d.slug === "2609.04452-trilogue-pipeline-ceiling");
    expect(entry).toBeDefined();
    expect(entry?.published_url).toBe("https://marimo.edgelesslab.com/2609.04452-trilogue-pipeline-ceiling/");
    expect(entry?.title).toBe("TRILOGUE: The Known-Source Ceiling");
    expect(entry?.category).toBe("Research");
    expect(entry?.tags).toContain("evaluation-boundary");
    expect(entry?.description).toContain("supplied article");
    expect(publishedMarimoDemos).toContainEqual(entry);
  });

  it("registers the 2609.04404 ASR hallucination taxonomy notebook after live verification", () => {
    const entry = marimoDemos.find(d => d.slug === "2609.04404-asr-hallucination-taxonomy");
    expect(entry).toBeDefined();
    expect(entry?.published_url).toBe("https://marimo.edgelesslab.com/2609.04404-asr-hallucination-taxonomy/");
    expect(entry?.title).toBe("ASR Grounding Failure Audit");
    expect(entry?.tags).toContain("hallucination");
  });

  it("keeps the withdrawn 2609.27051 anytime-valid-referee record for restoration", () => {
    const entry = marimoDemos.find(d => d.slug === "2609.27051-anytime-valid-referee");
    expect(entry).toBeDefined();
    // Withdrawn (t_2fe6e99e): the bundle is missing and the route serves the
    // root SPA fallback, so the record stays for restoration without a URL.
    expect(entry?.published_url).toBeNull();
    expect(entry?.title).toBe("The Evidence Wait Behind an Anytime-Valid Referee");
    expect(entry?.tags).toContain("anytime-valid-inference");
    expect(entry?.tags).toContain("sensitivity-analysis");
  });

  it("restores the 2607.00908-tasa-knapsack record after live title verification", () => {
    // Restored (t_0e7b0e7a) after the full-catalog deploy: canonical deployment
    // 8a9fc6b0-2ed6-4326-9ebb-ac9241469328 (2026-12-28T00:21:16Z, main
    // 2d0df62e) serves the approved index
    // 0d31b0b6f87c7ba838f000f335d0a5842a9220b80b83a1ac3422857039efe894 and
    // verifyMarimoLive reported served <title> == slug.
    const slug = "2607.00908-tasa-knapsack";
    const entry = publishedMarimoDemos.find(d => d.slug === slug);
    expect(entry).toMatchObject({
      title: "When Perplexity Protects the Wrong Layers",
      category: "Research",
      description: expect.stringContaining("3.5-bit layer budget"),
      tags: ["quantization", "mixed precision", "reasoning", "optimization", "model deployment"],
      published_url: `https://marimo.edgelesslab.com/${slug}/`,
    });
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 758, mount: slug, path: `public/marimo/${slug}`, root: "repository",
      sha256: "c6bdd5db280abd28caddac3a5aebe89832984021b3d1a34276b1441c626d3673",
    }]);
    expect(catalog.redirects).toContain(`/${slug}/assets/* /2605.21545-refusalbench-calibration/assets/:splat 200\n`);
  });

  it("registers the google-routing-failure-price notebook after live verification", () => {
    const entry = marimoDemos.find(d => d.slug === "google-routing-failure-price");
    expect(entry).toBeDefined();
    expect(entry?.published_url).toBe("https://marimo.edgelesslab.com/google-routing-failure-price/");
    expect(entry?.title).toBe("The Hidden Price of Unresolved Failures");
    expect(entry?.tags).toContain("model-routing");
  });

  it("keeps the withdrawn 2606.04781-pass-semantics record for restoration", () => {
    const entry = marimoDemos.find(d => d.slug === "2606.04781-pass-semantics");
    expect(entry).toBeDefined();
    // Withdrawn (t_2fe6e99e): the bundle is missing and the route serves the
    // root SPA fallback, so the record stays for restoration without a URL.
    expect(entry?.published_url).toBeNull();
    expect(entry?.title).toBe("One Benchmark Packet, Two Pass Rates");
    expect(entry?.tags).toContain("denominators");
  });

  it("registers the 2609.38372-self-optimizing-harness notebook after live verification", () => {
    const entry = marimoDemos.find(d => d.slug === "2609.38372-self-optimizing-harness");
    expect(entry).toBeDefined();
    expect(entry?.published_url).toBe("https://marimo.edgelesslab.com/2609.38372-self-optimizing-harness/");
    expect(entry?.title).toBe("A Runnable Edit Is Not a Promotable Harness");
    expect(entry?.tags).toContain("harness-evolution");
    expect(entry?.tags).toContain("governance");
  });

  it("registers the critic-approved 2609.10739 perfect aliasing probes bundle after live verification", () => {
    const slug = "2609.10739-perfect-aliasing-probes";
    const entry = publishedMarimoDemos.find(d => d.slug === slug);
    expect(entry).toMatchObject({
      title: "Perfect aliasing: when a truth probe cannot identify truth",
      category: "AI evaluation",
      published_url: "https://marimo.edgelesslab.com/2609.10739-perfect-aliasing-probes/",
      tags: ["interpretability", "truth-probes", "construct-validity", "evaluation", "synthetic-mechanism"],
    });
    expect(entry?.description).toContain("activation-space");
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 710, mount: slug, path: "public/marimo/2609.10739-perfect-aliasing-probes",
      root: "repository",
      sha256: "fcb0e39a7bc1ba80ca07d30902b71968a60c30d0b40a0389b04a1d9f07511b06",
    }]);
  });

  it("pins the exact live-witnessed unlearning recovery ladder bundle", () => {
    const slug = "2409.18025-unlearning-adversarial";
    expect(publishedMarimoDemos.find(d => d.slug === slug)).toMatchObject({
      title: "The Unlearning Recovery Ladder",
      category: "Research",
      published_url: `https://marimo.edgelesslab.com/${slug}/`,
      tags: ["machine-unlearning", "ai-safety", "adaptive-evaluation", "benchmarking"],
    });
    expect(marimoDemos.find(d => d.slug === slug)?.description).toContain("arXiv:2409.18025v6");
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 759, mount: slug, path: `${slug}/site`, root: "outputs",
      sha256: "1d0dc6e455a4e10059770be3e3f5b43dd078dfd5a05de1466d698c9910e90aa5",
    }]);
    expect(catalog.redirects).toContain(`/${slug}/assets/* /2607.06560-vision-unified-generation/assets/:splat 200\n`);
  });

  it("pins the exact live-witnessed flow-stock-quotient bundle", () => {
    const slug = "2211.04325-flow-stock-quotient";
    expect(publishedMarimoDemos.find(d => d.slug === slug)).toMatchObject({
      title: "Flow is not stock",
      category: "Research",
      published_url: `https://marimo.edgelesslab.com/${slug}/`,
      tags: ["measurement", "token-economics", "uncertainty", "evidence-boundaries"],
    });
    expect(marimoDemos.find(d => d.slug === slug)?.description).toContain("flow-to-stock");
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 759, mount: slug, path: `${slug}/site`, root: "outputs",
      sha256: "300fc7dada8347a80ca87a42e747a9c31496d4a21718790df1c89fd96d827f89",
    }]);
    expect(catalog.redirects).toContain(`/${slug}/assets/* /2607.06560-vision-unified-generation/assets/:splat 200\n`);
  });

  it("stages the critic-approved AuthGate action-anchoring bundle for publication", () => {
    const slug = "2610.16426-authgate-action-anchoring";
    const entry = marimoDemos.find(d => d.slug === slug);
    expect(entry).toMatchObject({
      title: "AuthGateBench: Context Must Change the Gate",
      category: "Research",
      tags: ["agent-security", "authorization", "policy", "contrast-pairs", "evaluation"],
    });
    expect(entry?.description).toContain("explicit governing policy changes action-anchoring");
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 710, mount: slug, path: `public/marimo/${slug}`,
      root: "repository",
      sha256: "37a2d5c490b3f6a8f0d439b565628bd8ddbea1f7f4cd85194052398925b745a9",
    }]);
  });

  it("stages the critic-approved InfiniteDiffusion query-order contract bundle for publication", () => {
    const slug = "2512.08309-query-order-contract";
    expect(marimoDemos.find(d => d.slug === slug)).toMatchObject({
      title: "InfiniteDiffusion: Query Order Should Not Matter",
      category: "Research",
      tags: ["diffusion", "procedural-generation", "caching", "reproducibility"],
    });
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 759, mount: slug, path: `${slug}/site`, root: "outputs",
      sha256: "f7df6ca3bafe5a7d9170c6ac6a6d7ac9c840b2415d1133790c98b6b180fc4336",
    }]);
    expect(catalog.redirects).toContain(`/${slug}/assets/* /2607.06560-vision-unified-generation/assets/:splat 200\n`);
  });

  it("registers the live-verified valid-prefix salvage bundle with its exact approved payload", () => {
    const slug = "2612.21833-valid-prefix-salvage";
    const entry = publishedMarimoDemos.find(d => d.slug === slug);
    expect(entry).toMatchObject({
      title: "Valid-prefix salvage",
      category: "Research",
      published_url: `https://marimo.edgelesslab.com/${slug}/`,
    });
    expect(entry?.description).toContain("No claim that the paper's model, benchmarks, or results were reproduced");
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 759, mount: slug, path: `${slug}/site`, root: "outputs",
      sha256: "04e1df006acc250a10134fda2c2d8c3ae03dcf8d0584d1a32701fddfb019a917",
    }]);
  });

  it("registers the live-witnessed conditional evidence boundary at its exact frozen bundle", () => {
    const slug = "2612.17446-conditional-evidence-boundary";
    const entry = publishedMarimoDemos.find(d => d.slug === slug);
    expect(entry).toMatchObject({
      title: "A Proof-Valid Statistic Is Still Conditional",
      category: "Research",
      tags: ["formal methods", "statistics", "hypothesis testing", "evidence boundaries"],
      published_url: `https://marimo.edgelesslab.com/${slug}/`,
    });
    expect(entry?.description).toContain("theorem validity, posted assumptions, and scientific-world adequacy separate");
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 759, mount: slug, path: `${slug}/site`, root: "outputs",
      sha256: "217fbb2ca0fef1db42f8630963b3a61bfe960e027e4bab6f674808c4b1bd1ae6",
    }]);
    expect(catalog.redirects).toContain(`/${slug}/assets/* /2607.06560-vision-unified-generation/assets/:splat 200\n`);
  });

  it("registers the live-verified HBM power underbound bundle with its exact approved payload", () => {
    const slug = "2610.14244-hbm-power-underbound";
    const entry = publishedMarimoDemos.find(d => d.slug === slug);
    expect(entry).toMatchObject({
      title: "HBM Power Envelope Gap",
      category: "Research",
      tags: ["HBM", "hardware", "power", "reproducibility"],
      published_url: `https://marimo.edgelesslab.com/${slug}/`,
    });
    expect(entry?.description).toContain("exceeded the strongest JEDEC current-measurement loop");
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 759, mount: slug, path: `${slug}/site`, root: "outputs",
      sha256: "a5db174cb63e068e86811b4402b16c1af783afa8ac0e2899ee007dc3294f23ee",
    }]);
    expect(catalog.redirects).toContain(`/${slug}/assets/* /2607.06560-vision-unified-generation/assets/:splat 200\n`);
  });
  it("restores the 2611.24738-one-pass-stage-accounting record after live title verification", () => {
    // Restored (t_0e7b0e7a) after the full-catalog deploy: canonical deployment
    // 8a9fc6b0-2ed6-4326-9ebb-ac9241469328 (2026-12-28T00:21:16Z, main
    // 2d0df62e) serves index
    // c5d5697baf662781c6c141523706d127f30fa3765e9e0e96e306abd109719b59 and
    // verifyMarimoLive reported served <title> == slug.
    const slug = "2611.24738-one-pass-stage-accounting";
    const entry = publishedMarimoDemos.find(d => d.slug === slug);
    expect(entry).toMatchObject({
      title: "One Pass Stage Accounting",
      description: expect.stringContaining("one-pass language"),
      category: "Research",
      tags: ["one-pass", "language", "evaluation", "stage", "accounting"],
      published_url: `https://marimo.edgelesslab.com/${slug}/`,
    });
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 759, mount: slug, path: `${slug}/site`, root: "outputs",
      sha256: "d6027d6c27a8c491358d087f926561d4163c8c65d25e42264fce0ca6bae6f257",
    }]);
  });

  it("registers the live-witnessed memorization-window bundle at its exact approved payload", () => {
    // Critic card t_ea1392b0 approved source 3ec60c2b..., index 6c45d465...
    // and this catalog pin on 2026-12-28. Verifier publication (t_8f7376f5)
    // witnessed canonical deployment f9bd4a05 serving <title>
    // 2505.17638-memorization-window and the 4 -> 64 stop control.
    const slug = "2505.17638-memorization-window";
    const entry = publishedMarimoDemos.find(d => d.slug === slug);
    expect(entry).toMatchObject({
      title: "Diffusion Training Has Two Clocks",
      category: "Research",
      tags: ["diffusion-models", "memorization", "early-stopping"],
      published_url: `https://marimo.edgelesslab.com/${slug}/`,
    });
    expect(entry?.description).toContain("dataset-invariant early-stopping policy");
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 758, mount: slug, path: `${slug}/site`, root: "outputs",
      sha256: "dbf614fd2b8c06bf59d5c82cdfe13f9c3a67d3231e3c443573095adc6614f6c4",
    }]);
    expect(catalog.redirects).toContain(`/${slug}/assets/* /2607.06560-vision-unified-generation/assets/:splat 200\n`);
  });

  it("registers the live-witnessed social-influence-attention bundle at its exact approved payload", () => {
    // Critic card t_5838cab4 approved source b1f5cdd2..., index 9a81d479...
    // and this catalog pin on 2026-12-28. Verifier publication (t_140d0fc0)
    // witnessed canonical deployment 57079a3c serving <title>
    // 2609.22408-social-influence-attention and the 50 -> 100 popularity
    // exposure slider control.
    const slug = "2609.22408-social-influence-attention";
    const entry = publishedMarimoDemos.find(d => d.slug === slug);
    expect(entry).toMatchObject({
      title: "When Popularity Becomes Part of the Evidence",
      category: "AI evaluation",
      tags: ["multi-agent systems", "social influence", "scientific attention", "evaluation"],
      published_url: `https://marimo.edgelesslab.com/${slug}/`,
    });
    expect(entry?.description).toContain("measured endpoints and interpolated sensitivity");
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 759, mount: slug, path: `${slug}/site`, root: "outputs",
      sha256: "f93c40220aacc52a30ff10101ab5a0d2d2cb4f8e590510e8a6a215e768cef934",
    }]);
    expect(catalog.redirects).toContain(`/${slug}/assets/* /2607.06560-vision-unified-generation/assets/:splat 200\n`);
  });

  it("registers the live-witnessed nmr-verifier-ablation bundle at its exact approved payload", () => {
    // Critic card t_cf9716c7 approved source 6e0db7e1..., index 39db51f0...
    // and this catalog pin on 2026-12-28. Verifier publication (t_00e4a01f)
    // witnessed canonical deployment 5197878c serving <title>
    // 2612.28288-nmr-verifier-ablation and the 19/20 -> 14/20 operating-point
    // slider control.
    const slug = "2612.28288-nmr-verifier-ablation";
    const entry = publishedMarimoDemos.find(d => d.slug === slug);
    expect(entry).toMatchObject({
      title: "NMR Agents: Separate the Verifier from the Headline",
      category: "Research",
      tags: ["scientific agents", "NMR", "verification", "uncertainty", "ablation"],
      published_url: `https://marimo.edgelesslab.com/${slug}/`,
    });
    expect(entry?.description).toContain("generator-verifier ablation");
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 759, mount: slug, path: `${slug}/site`, root: "outputs",
      sha256: "905da339c96d335948d5cbf298e81422e022112006dd2db710b4c57b6408597d",
    }]);
    expect(catalog.redirects).toContain(`/${slug}/assets/* /2607.06560-vision-unified-generation/assets/:splat 200\n`);
  });

  it("admits the corrected Waterlines payload to the gallery after exact-title live witnesses", () => {
    // Critic card t_ecf9bda0 approved the casing-only title correction
    // (source d56f1a50..., index 1697fd62..., export tree ea605c23...).
    // Verifier promotion t_ffc0901c re-packaged the complete 4,167-file
    // aggregate (manifest 44d6bbb3..., only waterlines/index.html changed from
    // the retained baseline), deployed production de24804b-95b2-4576-b7dd-42562802b661
    // (source 658e3fe0062cc809aba898032991c450cc44dc16) at 2027-01-01T08:1xZ,
    // and witnessed the immutable preview and custom domain: HTTP 200 with exact
    // <title>waterlines</title>, index sha 1697fd62..., sampled rewritten asset
    // sha 0c2d74fc..., 66/66 catalog mounts, 4,940/4,940 payload responses
    // byte-identical (the only 308 is /404.html -> /404), unknown slug and
    // missing asset 404. Headless 1440/375: Station {Astoria, Seattle}, Month
    // index slider; Astoria 1990-01 +0.138 m, Seattle +0.065 m, ArrowRight x2
    // 1990-03 -0.048 m, End 2026-01 No observation, Home, Astoria +0.138 m,
    // track drag 2008-01 +0.130 m; 4 SVGs / 33 texts in bounds, overflow 0,
    // zero page/console/request errors; screenshots byte-identical to the
    // critic-reviewed corrected export shots.
    const slug = "waterlines";
    const entry = publishedMarimoDemos.find(d => d.slug === slug);
    expect(entry).toMatchObject({
      title: "Waterlines",
      category: "Research",
      tags: ["noaa", "tide-gauge", "time-series", "geojson", "data-story"],
      published_url: `https://marimo.edgelesslab.com/${slug}/`,
    });
    expect(entry?.description).toContain("local mean sea level");
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 709, mount: slug, path: `${slug}/site`, root: "outputs",
      sha256: "ea605c23943f15a9e477c494a6de2a916a2d6cdc6fd50c94353b4b5cd0d23986",
    }]);
    expect(catalog.redirects).toContain(`/${slug}/assets/* /assets/:splat 200\n`);
  });

  it("migrates the 2608.11227-directional-side-effects fallback to its critic-approved bundle after live witnesses", () => {
    // Verifier publication (t_607eaf12) witnessed canonical deployment
    // 160471d1-7c46-4585-999f-1eb2625d1257 (2027-01-01T05:25Z): 200 with
    // byte-identical index f7e4bcf4..., 525/525 logical payload files matching
    // the package manifest, 66/66 catalog mounts and 4/4 remaining fallbacks
    // matching, slider 25 -> 100 at both widths with the exact operating-point
    // heading change, data-share and SVG hash changing, zero page/console/HTTP
    // errors, and the synthetic-mechanism Evidence boundary still visible.
    const slug = "2608.11227-directional-side-effects";
    const entry = publishedMarimoDemos.find(d => d.slug === slug);
    expect(entry).toMatchObject({
      title: "Direction Has an Arrow: Why Cosine Misses Steering Side Effects",
      category: "Research",
      tags: ["activation steering", "side effects", "representation geometry", "forecasting", "AI safety"],
      published_url: `https://marimo.edgelesslab.com/${slug}/`,
    });
    expect(entry?.description).toContain("opposite-sign steering effects");
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 525, mount: slug, path: `${slug}/site`, root: "outputs",
      sha256: "b032b00e9636de312c18b61f4d578ef57c9e70ec170e627789fe12375991bab3",
    }]);
    expect(catalog.redirects).toContain(`/${slug}/assets/* /2608.15127-cache-binding-regimes/assets/:splat 200\n`);
  });

  it("registers the live-witnessed Feigenbaum bundle at its exact approved payload", () => {
    // Critic card t_7e17858f approved source f8c70947..., index 122c6363...
    // (759 files / 47,488,220 bytes). Verifier publication (t_71b37573) witnessed
    // canonical deployment 160471d1-7c46-4585-999f-1eb2625d1257 (source 2249664,
    // 2027-01-01T05:25Z; union catalog carrying this mount) and its own first
    // deployment e9cf2ace-e1f4-4b60-966d-0e33c0efcc20 (source 3956e9730,
    // 2027-01-01T05:03Z): 200 with byte-identical index 122c6363..., 759/759
    // logical files matching the approved manifest, and
    // the 3 -> 6 "Ratios to reveal" slider control (heading
    // "3 ratios revealed - latest 4.668403926" -> "6 ratios revealed -
    // latest 4.669191002", SVG data-levels 3 -> 6, 3 -> 6 circles, chart hash
    // 747ed26b -> de650b4d) at 1440x1000 and 390x844 with zero page/console/
    // request/HTTP errors and zero overflow.
    const slug = "emergence-logistic-feigenbaum-ca";
    const entry = publishedMarimoDemos.find(d => d.slug === slug);
    expect(entry).toMatchObject({
      title: "Feigenbaum's convergence ladder",
      category: "Research",
      tags: ["chaos theory", "logistic map", "period doubling", "numerical methods"],
      published_url: `https://marimo.edgelesslab.com/${slug}/`,
    });
    expect(entry?.description).toContain("logistic-map spacing ratios");
    const catalog = JSON.parse(readFileSync(join(process.cwd(), "scripts/marimo-pages-catalog.json"), "utf8"));
    expect(catalog.fallbacks).not.toHaveProperty(slug);
    expect(catalog.sources.filter((s: { mount: string }) => s.mount === slug)).toEqual([{
      files: 759, mount: slug, path: `${slug}/site`, root: "outputs",
      sha256: "35f54c0892fff38473a63b9c8f01f52fa1a90f357a65f366bdf10c60991bdc20",
    }]);
    expect(catalog.redirects).toContain(`/${slug}/assets/* /2607.06560-vision-unified-generation/assets/:splat 200\n`);
  });
});

describe("per-notebook registry files", () => {
  const write = (dir: string, slug: string, extra: Partial<MarimoDemo> = {}) =>
    writeFileSync(join(dir, `${slug}.json`), JSON.stringify({ ...fixture(slug), ...extra }));
  const scratch = () => mkdtempSync(join(tmpdir(), "marimo-entries-"));

  it("collects one file per notebook so parallel publishes never edit the same path", () => {
    const dir = scratch();
    write(dir, "beta");
    write(dir, "alpha");
    expect(loadMarimoDemos(dir).map((demo) => demo.slug)).toEqual(["alpha", "beta"]);
    // A second lane adding its own notebook file only adds a path: nothing shared, no conflict.
    write(dir, "aardvark");
    expect(loadMarimoDemos(dir).map((demo) => demo.slug)).toEqual(["aardvark", "alpha", "beta"]);
  });

  it("refuses an entry whose filename disagrees with its slug, or that is not JSON", () => {
    const dir = scratch();
    writeFileSync(join(dir, "wrong-name.json"), JSON.stringify(fixture("real-slug")));
    expect(() => loadMarimoDemos(dir)).toThrow(/must be named after its slug/);
    rmSync(join(dir, "wrong-name.json"));
    writeFileSync(join(dir, "broken.json"), "{ not json }");
    expect(() => loadMarimoDemos(dir)).toThrow();
  });

  it("ships exactly one registry file per collected entry, named after its slug", () => {
    const files = readdirSync(MARIMO_ENTRIES_DIR).filter((name) => name.endsWith(".json")).sort();
    expect(files.length).toBeGreaterThan(0);
    expect(files).toEqual(marimoDemos.map((demo) => `${demo.slug}.json`).sort());
  });
});