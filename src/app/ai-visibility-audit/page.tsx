import { ArrowRight, Mail } from "lucide-react";
import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";
import { JsonLd } from "@/components/json-ld";
import { ServiceCtaLink } from "@/components/service-cta-link";
import { createPageMetadata } from "@/lib/metadata";

// Copy source: .runtime/geo-trial/OFFER-PAGE-COPY-DECK.md (card t_e70bf210).
// COPY blocks are reproduced verbatim; build notes and [S#] tags stay off the page.
// No price figure is approved: every tier reads "On request" and the JSON-LD
// deliberately carries a Service node only, with no offer or price fields.

const CTA_HREF = "mailto:david@edgelesslab.com?subject=AI-visibility%20audit";

export const metadata = createPageMetadata({
  title: "AI-Visibility Audit",
  description:
    "Does an AI assistant name your business when a customer asks who to hire? We ask it the questions your buyers ask, on a stated date, and show you where you're invisible and why.",
  path: "/ai-visibility-audit",
  keywords: [
    "AI visibility audit",
    "AI search visibility",
    "generative engine optimization",
    "AI assistant recommendations",
    "local business AI search",
  ],
});

const questionKinds = [
  {
    title: "Do they know you?",
    body: "We ask about your business by name, e.g.",
    example: "\u201cWhat is <your business>?\u201d",
  },
  {
    title: "Do they recommend you?",
    body: "We ask the general buyer question, e.g.",
    example: "\u201cWho are the best roofing companies in Vancouver, Washington?\u201d",
  },
  {
    title: "Do they pick you for your specialty?",
    body: "We ask the specific questions your own pages say you serve, e.g.",
    example: "\u201cfinancial advisor for millennials in Cincinnati Ohio.\u201d",
  },
];

const verdicts = [
  ["Cited", "The assistant linked your own website as a source."],
  ["Mentioned", "The assistant named you but didn't link your site."],
  ["Absent", "You weren't in the answer."],
  [
    "Unavailable",
    "We couldn't get an answer from that assistant (login wall, usage limit, bot check). We never count this as a zero.",
  ],
];

const tierColumns = ["Directional read", "Minimum audit", "Standard audit"];

const tierRows: Array<[string, string, string, string]> = [
  ["Assistants asked", "1", "3", "3"],
  ["Questions", "3 (one of each kind)", "3 (one of each kind)", "9 (three of each kind)"],
  ["Times each question is asked", "1", "3", "3"],
  ["Total answers recorded", "3", "27", "81"],
  ["Audit report", "1 page", "Full", "Full, broken out by question kind"],
  ["Paste-ready schema fix file", "\u2713", "\u2713", "\u2713"],
  ["Page briefs for lost questions", "\u2014", "Top 3 losses", "Every loss"],
  ["Re-measurement after fixes", "\u2014", "Add-on", "Add-on"],
  ["Raw answer files attached", "\u2713", "\u2713", "\u2713"],
  ["Available", "Now", "Not yet, see note", "Not yet, see note"],
  ["Price", "On request", "On request", "On request"],
];

const deliverables = [
  [
    "Audit report.",
    "A method block (which assistants, their status, the exact questions, the date, how many times each was asked), a verdict for every question, who was cited instead, the pattern behind your wins and losses, and an honest list of the questions content can't win.",
  ],
  [
    "Schema fix file.",
    "A corrected structured-data file for your site that you paste in, plus a list of the defects it fixes. Our worked example fixed a phone number that disagreed with the site, a misspelled property that browsers and assistants silently ignored, an outdated insecure reference, and a business record with no links to the firm's official profiles.",
  ],
  [
    "Page briefs (Minimum and Standard).",
    "One per question you lost: the question word for word, the page that won it, your own page (or the gap), and the specific change to make.",
  ],
  [
    "Re-measurement (add-on).",
    "We run the identical questions again after your fixes and show the before and after for each one, with both sets of raw answers.",
  ],
];

const limits = [
  [
    "No guaranteed ranking.",
    "The audit records what specific assistants answered on a specific date. Assistants change their answers. We can't promise you'll be recommended, or that a result will repeat on demand.",
  ],
  [
    "We won't sell you a fight you can't win.",
    "Some \u201cbest of\u201d lists only include businesses above a hard threshold, such as a minimum firm size. When that's why you're losing, we say so plainly and we don't sell content work against it. We point you at the specialty questions you can win.",
  ],
  [
    "The assistant we use today reads search snippets, not full pages.",
    "Its answers say so themselves (e.g. \u201cthis answer rests on search-result snippets only\u201d). We state this in every report. An assistant that reads whole pages might cite more.",
  ],
  [
    "One assistant is a directional read, not a market measure.",
    "With fewer than three assistants, the report is titled DIRECTIONAL and quotes no percentages.",
  ],
  [
    "\u201cUnavailable\u201d is not \u201czero.\u201d",
    "If an assistant can't be reached (login wall, usage limit, bot check), we record it as unavailable with the reason. We never count it as you being absent.",
  ],
  [
    "No before/after claim without a re-measurement.",
    "Our worked example proves the diagnosis and why it happens. It doesn't yet prove that the fixes move the answer. We'll only claim improvement after re-running the identical questions.",
  ],
  [
    "Your results stay private.",
    "We don't publish or share any audit without your permission, and examples on this page are anonymised.",
  ],
  [
    "Not legal, compliance or marketing-agency work.",
    "We measure and hand you fixes. We don't write your content program or give regulatory advice.",
  ],
];

const eyebrow = "mb-3 font-mono text-xs uppercase tracking-[0.18em]";
const h2 = "mb-6 text-3xl font-semibold tracking-tight";

function CtaButton({ name }: { name: string }) {
  return (
    <ServiceCtaLink
      href={CTA_HREF}
      name={name}
      className="inline-flex h-11 items-center gap-2 border px-5 font-mono text-xs uppercase tracking-[0.1em] transition-all hover:brightness-110"
      style={{
        color: "var(--green)",
        borderColor: "rgba(52,211,153,0.35)",
        background: "rgba(52,211,153,0.08)",
      }}
    >
      <Mail size={14} />
      Email us to request an audit
      <ArrowRight size={14} />
    </ServiceCtaLink>
  );
}

export default function AiVisibilityAuditPage() {
  return (
    <div className="flex min-h-full flex-col" style={{ background: "var(--bg-base)" }}>
      <Nav />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: "AI-Visibility Audit",
          serviceType: "AI search visibility audit",
          provider: {
            "@type": "Organization",
            name: "Edgeless Lab",
            url: "https://edgelesslab.com",
          },
          url: "https://edgelesslab.com/ai-visibility-audit/",
          description:
            "We ask AI assistants the questions your buyers ask, on a stated date, record what they answered, and show which questions you're missing from, who is named instead, and paste-ready fixes for the winnable ones.",
        }}
      />

      <main id="main-content" className="flex-1">
        {/* 1. Hero */}
        <section className="px-6 pb-20 pt-36">
          <div className="mx-auto max-w-[1080px]">
            <div className="lab-metadata mb-6 flex items-center gap-3" style={{ color: "var(--relay)" }}>
              <span className="h-2 w-2" style={{ background: "var(--relay)" }} />
              AI-Visibility Audit
            </div>
            <h1
              className="mb-6 max-w-4xl text-[clamp(2.4rem,6vw,5rem)] font-bold leading-[0.95] tracking-tight"
              style={{ color: "var(--text-primary)" }}
            >
              The assistant knows your business. Does it recommend you?
            </h1>
            <p className="mb-8 max-w-3xl text-lg leading-8" style={{ color: "var(--text-secondary)" }}>
              More and more customers ask an AI assistant &ldquo;who&apos;s the best plumber in my city?&rdquo;
              before they search. We ask those same questions on a stated date and record what the assistant
              actually answered. Then we show you which questions you&apos;re missing from, who gets named instead,
              and the fixes you can paste in for the ones that are winnable.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <CtaButton name="ai_visibility_audit_hero" />
              <a
                href="#what-you-get"
                className="inline-flex h-11 items-center gap-2 px-5 font-mono text-xs uppercase tracking-[0.1em] transition-colors hover:text-white"
                style={{ color: "var(--text-secondary)" }}
              >
                What you get
                <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </section>

        {/* 2. What the audit measures */}
        <section id="what-we-measure" className="px-6 py-20" style={{ background: "var(--bg-surface)" }}>
          <div className="mx-auto max-w-[1080px]">
            <p className={eyebrow} style={{ color: "var(--accent)" }}>Method</p>
            <h2 className={h2} style={{ color: "var(--text-primary)" }}>What we measure</h2>
            <p className="mb-8 max-w-3xl text-base leading-7" style={{ color: "var(--text-secondary)" }}>
              We ask AI assistants three kinds of question, word for word as a customer would ask them. We never put
              your name in the buyer questions, because that would measure our prompt instead of the assistant.
            </p>
            <ol className="mb-10 grid gap-4 md:grid-cols-3">
              {questionKinds.map((kind, i) => (
                <li
                  key={kind.title}
                  className="border p-5"
                  style={{ borderColor: "var(--border-subtle)", background: "rgba(9,9,11,0.45)" }}
                >
                  <span className="font-mono text-xs" style={{ color: "var(--accent)" }}>0{i + 1}</span>
                  <h3 className="mb-2 mt-2 text-lg font-semibold" style={{ color: "var(--text-primary)" }}>
                    {kind.title}
                  </h3>
                  <p className="text-sm leading-6" style={{ color: "var(--text-secondary)" }}>
                    {kind.body} <em>{kind.example}</em>
                  </p>
                </li>
              ))}
            </ol>

            <p className="mb-4 text-base" style={{ color: "var(--text-secondary)" }}>
              Every answer gets one of four verdicts:
            </p>
            <div className="mb-8 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr style={{ color: "var(--text-tertiary)" }}>
                    <th className="border-b py-2 pr-6 font-mono text-xs uppercase tracking-[0.12em]" style={{ borderColor: "var(--border-subtle)" }}>Verdict</th>
                    <th className="border-b py-2 font-mono text-xs uppercase tracking-[0.12em]" style={{ borderColor: "var(--border-subtle)" }}>What it means</th>
                  </tr>
                </thead>
                <tbody>
                  {verdicts.map(([verdict, meaning]) => (
                    <tr key={verdict}>
                      <td className="border-b py-3 pr-6 font-semibold" style={{ borderColor: "var(--border-subtle)", color: "var(--text-primary)" }}>{verdict}</td>
                      <td className="border-b py-3" style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}>{meaning}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="max-w-3xl text-base leading-7" style={{ color: "var(--text-secondary)" }}>
              For every question you lose, we list who was cited instead, and we separate{" "}
              <strong>directories and review sites</strong> from <strong>competing businesses</strong>. &ldquo;A
              directory is cited for your customers&apos; question&rdquo; and &ldquo;a rival firm is recommended ahead of
              you&rdquo; are different problems with different fixes.
            </p>
          </div>
        </section>

        {/* 3. What you get, per tier */}
        <section id="what-you-get" className="px-6 py-20">
          <div className="mx-auto max-w-[1080px]">
            <p className={eyebrow} style={{ color: "var(--accent)" }}>Tiers</p>
            <h2 className={h2} style={{ color: "var(--text-primary)" }}>What you get</h2>
            <div className="mb-10 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr>
                    <th className="border-b py-3 pr-4" style={{ borderColor: "var(--border-subtle)" }} />
                    {tierColumns.map((col) => (
                      <th key={col} className="border-b py-3 pr-4 text-base font-semibold" style={{ borderColor: "var(--border-subtle)", color: "var(--text-primary)" }}>
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tierRows.map(([label, ...cells]) => {
                    const emphasise = label === "Available" || label === "Price";
                    return (
                      <tr key={label} data-row={label}>
                        <th scope="row" className="border-b py-3 pr-4 font-semibold" style={{ borderColor: "var(--border-subtle)", color: "var(--text-primary)" }}>
                          {label}
                        </th>
                        {cells.map((cell, i) => (
                          <td
                            key={`${label}-${i}`}
                            className="border-b py-3 pr-4"
                            style={{
                              borderColor: "var(--border-subtle)",
                              color: emphasise && i === 0 ? "var(--green)" : "var(--text-secondary)",
                              fontWeight: emphasise && (i === 0 || label === "Price") ? 600 : 400,
                            }}
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <h3 className="mb-4 text-xl font-semibold" style={{ color: "var(--text-primary)" }}>
              What&apos;s in each deliverable
            </h3>
            <ul className="mb-8 grid gap-4 md:grid-cols-2">
              {deliverables.map(([title, body]) => (
                <li key={title} className="border p-5 text-sm leading-6" style={{ borderColor: "var(--border-subtle)", background: "var(--bg-surface)", color: "var(--text-secondary)" }}>
                  <strong style={{ color: "var(--text-primary)" }}>{title}</strong> {body}
                </li>
              ))}
            </ul>
            <p className="max-w-3xl border-l-2 pl-4 text-sm leading-7" style={{ borderColor: "var(--accent)", color: "var(--text-secondary)" }}>
              <strong style={{ color: "var(--text-primary)" }}>Why the two bigger tiers aren&apos;t available yet:</strong>{" "}
              a fair audit asks at least three different assistants several times each. Today only one assistant
              passes our test (a control question it must answer with real sources). We&apos;ll open the Minimum and
              Standard audits when two more pass. Until then, a single-assistant result is labelled{" "}
              <em>directional</em> and we don&apos;t quote percentages from it.
            </p>
          </div>
        </section>

        {/* 5. Proof block (between tiers and limits) */}
        <section id="measured-so-far" className="px-6 py-20" style={{ background: "var(--bg-surface)" }}>
          <div className="mx-auto max-w-[1080px]">
            <p className={eyebrow} style={{ color: "var(--accent)" }}>Evidence</p>
            <h2 className={h2} style={{ color: "var(--text-primary)" }}>What we&apos;ve measured so far</h2>
            <div className="grid gap-6 text-base leading-7 lg:grid-cols-3" style={{ color: "var(--text-secondary)" }}>
              <div>
                <p className="mb-3">
                  <strong style={{ color: "var(--text-primary)" }}>Known, but not chosen.</strong> We asked one AI
                  assistant about six local businesses: plumbing and HVAC, roofing, cosmetic dentistry and financial
                  advisory, across Portland, Vancouver WA, Seattle and Cincinnati.
                </p>
                <ul className="list-disc space-y-2 pl-5 text-sm leading-6">
                  <li>
                    Asked about each business by name, it <strong>knew all six</strong>: it linked 5 of their websites
                    and named the sixth without a link.
                  </li>
                  <li>
                    Asked the buyer question for their trade and city, it <strong>recommended 1 of the 6</strong>.
                    Directories, review sites and a few competitors with a page that answered the question directly
                    were cited instead.
                  </li>
                </ul>
              </div>
              <p>
                <strong style={{ color: "var(--text-primary)" }}>Why the one win happened.</strong> For one financial
                advisory firm, the assistant linked the firm on 3 of 3 questions by name and on 0 of 5 general
                &ldquo;best advisor in Cincinnati&rdquo; questions. On five specialty questions it won exactly one:{" "}
                <em>&ldquo;financial advisor for millennials in Cincinnati Ohio&rdquo;</em>. The firm has a page written
                for that audience. It lost the first-responder question to competitors that each have a dedicated
                police-and-fire pension page. The pattern:{" "}
                <strong>you get cited when a page on your site answers the buyer&apos;s exact question.</strong>
              </p>
              <p>
                <strong style={{ color: "var(--text-primary)" }}>We ran it on ourselves too.</strong> Asked by name, the
                assistant linked Edgeless Lab. Asked the general question for what we make, it didn&apos;t name us.
                Same gap.
              </p>
            </div>
            <p className="mt-8 text-sm italic leading-6" style={{ color: "var(--text-tertiary)" }}>
              All of this is one assistant, asked once per question, in September 2026. It&apos;s directional.
              That&apos;s exactly why the full audit asks three assistants, three times each.
            </p>
          </div>
        </section>

        {/* 4. Honest limits */}
        <section id="limits" className="px-6 py-20">
          <div className="mx-auto max-w-[1080px]">
            <p className={eyebrow} style={{ color: "var(--accent)" }}>Limits</p>
            <h2 className="mb-3 text-3xl font-semibold tracking-tight" style={{ color: "var(--text-primary)" }}>
              What this audit does not do
            </h2>
            <p className="mb-8 text-base" style={{ color: "var(--text-secondary)" }}>
              We put these in the audit report itself, not in small print.
            </p>
            <ol className="grid gap-4 md:grid-cols-2">
              {limits.map(([title, body], i) => (
                <li key={title} className="flex gap-4 border p-5 text-sm leading-6" style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}>
                  <span className="font-mono text-xs" style={{ color: "var(--accent)" }}>{i + 1}.</span>
                  <span>
                    <strong style={{ color: "var(--text-primary)" }}>{title}</strong> {body}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 6. Price and CTA */}
        <section id="request" className="px-6 py-20" style={{ background: "var(--bg-surface)" }}>
          <div className="mx-auto grid max-w-[1080px] gap-10 md:grid-cols-2">
            <div>
              <p className={eyebrow} style={{ color: "var(--accent)" }}>Price</p>
              <h2 className="mb-4 text-3xl font-semibold tracking-tight" style={{ color: "var(--text-primary)" }}>Price</h2>
              <p className="text-base leading-7" style={{ color: "var(--text-secondary)" }}>
                <strong style={{ color: "var(--text-primary)" }}>Pricing on request.</strong> Every audit starts with a
                short conversation with the founder about your business, your city, and the questions your customers
                ask. You&apos;ll get a fixed quote before anything runs.
              </p>
            </div>
            <div>
              <p className={eyebrow} style={{ color: "var(--accent)" }}>Start</p>
              <h2 className="mb-4 text-3xl font-semibold tracking-tight" style={{ color: "var(--text-primary)" }}>Request an audit</h2>
              <p className="mb-6 text-base leading-7" style={{ color: "var(--text-secondary)" }}>
                Tell us your business name, website, city, and what you do. We&apos;ll reply with the questions we&apos;d
                ask the assistants and a quote.
              </p>
              <CtaButton name="ai_visibility_audit_request" />
              <p className="mt-4 text-sm italic" style={{ color: "var(--text-tertiary)" }}>
                Prefer to write it yourself?{" "}
                <a href="mailto:david@edgelesslab.com" className="underline underline-offset-4" style={{ color: "var(--relay)" }}>
                  david@edgelesslab.com
                </a>
              </p>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
