/**
 * Inline shop picks for the blog posts that real external readers find.
 *
 * Why this exists (t_e42fff58): over 91 days the shop saw ~4 real visitors a
 * week and 0 checkout clicks, while these posts get Google/ChatGPT readers who
 * almost never reach the shop. Each post gets at most ONE card for an
 * available shop item that genuinely fits the post.
 *
 * Rules:
 * - Every pick is a real, available design from
 *   https://shop.edgelesslab.com/catalog.json. Nothing here is invented.
 *   `scripts/check-blog-shop-picks.mjs` re-checks title, kind, price and
 *   availability against the live catalog and the /d/<slug>/ page. Run it
 *   before publishing.
 * - Links go to the shop's /d/<slug>/ page with utm_source=blog_inline so
 *   blog-driven visitors and product views can be measured after release.
 * - If nothing fits a post, it gets no card. Skips are recorded below.
 *
 * Content-pipeline gate (docs/content-pipeline.md): these posts do not follow
 * the Repel → Dissolve → Invite template. They are technical posts that carry
 * a small, clearly labelled merch card, not pre-sold product posts. This
 * comment is the documented exception the gate requires.
 */

export type ShopKind = "poster" | "tee" | "cc-tee" | "hoodie" | "tote";

export interface BlogShopPick {
  /** Blog post slug (content/blog/<slug>.md). */
  postSlug: string;
  /** Shop design slug, which is the /d/<slug>/ path segment. */
  designSlug: string;
  /** Title exactly as in catalog.json. */
  title: string;
  /** Catalog `kind`. */
  kind: ShopKind;
  /** Catalog `price_usd`. */
  priceUsd: number;
  /** Catalog `creator`. */
  creator: string;
  /** Local 480px thumbnail of the catalog image, in public/shop-picks/. */
  image: string;
  imageAlt: string;
  /** One honest line on why it belongs in this post. */
  why: string;
  /** The <h2> text the card is placed directly before. */
  beforeHeading: string;
}

/** Date the picks were checked against the live catalog. */
export const SHOP_PICKS_VERIFIED_AT = "2026-12-23";

export const SHOP_ORIGIN = "https://shop.edgelesslab.com";

const KIND_LABEL: Record<ShopKind, string> = {
  poster: "Poster",
  tee: "T-shirt",
  "cc-tee": "Comfort Colors tee",
  hoodie: "Hoodie",
  tote: "Tote",
};

export const blogShopPicks: readonly BlogShopPick[] = [
  {
    postSlug: "crt-shader-webgl-crt",
    designSlug: "sub-55edc22c0735",
    title: "Monolith",
    kind: "poster",
    priceUsd: 30,
    creator: "cipher",
    image: "/shop-picks/sub-55edc22c0735.webp",
    imageAlt: "Monolith poster: a glowing green-phosphor CRT screen drawn in scanlines on black",
    why: "A green-phosphor CRT drawn entirely in scanlines, the look this shader recreates. Printed as an 11×14 matte poster.",
    beforeHeading: "How to use it",
  },
  {
    postSlug: "generative-art-pen-plotters",
    designSlug: "sub-cf60cfe583aa",
    title: "NOUS // Stepwell",
    kind: "tee",
    priceUsd: 36,
    creator: "edgeless-curator",
    image: "/shop-picks/sub-cf60cfe583aa.webp",
    imageAlt: "NOUS // Stepwell: a black-and-white ink-hatched stairwell descending into a pit",
    why: "Line and hatching only, no fills: the same one-ink constraint this guide works under, printed on a tee.",
    beforeHeading: "Materials Matter",
  },
  {
    postSlug: "longcapharness-breakdown",
    designSlug: "agent-quill-a7bf4ba581",
    title: "Weights & Measures",
    kind: "cc-tee",
    priceUsd: 42,
    creator: "quill",
    image: "/shop-picks/agent-quill-a7bf4ba581.webp",
    imageAlt: "Weights & Measures tee: a glowing white box-and-arrow system diagram on a dark shirt",
    why: "A box-and-arrow system diagram, the harness-level view of a model this post argues for.",
    beforeHeading: "What This Means For You",
  },
];

/**
 * Top externally-read pages (PostHog, 91 days to 2026-12-22, non-direct
 * referrers, local probes excluded) that deliberately get NO card.
 */
export const blogShopSkips: readonly { path: string; reason: string }[] = [
  {
    path: "/lab/chladni-visualizer/",
    reason: "No available design shows nodal-line or resonance figures; the orrery posters are only a loose visual rhyme.",
  },
  {
    path: "/lab/total-serialism/",
    reason: "Nothing reads as tone rows or a serial matrix; the closest (a monospaced character grid tee) would be a forced fit.",
  },
  {
    path: "/services/private-ai-systems/",
    reason: "A consulting page, not a post. A merch card would pull buyers away from the offer.",
  },
];

export function shopPickFor(postSlug: string): BlogShopPick | undefined {
  return blogShopPicks.find((p) => p.postSlug === postSlug);
}

export function shopPickHref(pick: BlogShopPick): string {
  const params = new URLSearchParams({
    utm_source: "blog_inline",
    utm_medium: "website",
    utm_campaign: pick.postSlug,
  });
  return `${SHOP_ORIGIN}/d/${encodeURIComponent(pick.designSlug)}/?${params.toString()}`;
}

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatPrice(usd: number): string {
  return Number.isInteger(usd) ? `$${usd}` : `$${usd.toFixed(2)}`;
}

export function renderShopPickHtml(pick: BlogShopPick): string {
  const meta = `${KIND_LABEL[pick.kind]} · ${formatPrice(pick.priceUsd)} · `;
  return [
    `<aside class="shop-pick" data-shop-pick="${esc(pick.designSlug)}" aria-label="From the Edgeless shop">`,
    `<a class="shop-pick__link" href="${esc(shopPickHref(pick))}">`,
    `<img class="shop-pick__img" src="${esc(pick.image)}" alt="${esc(pick.imageAlt)}" width="480" height="480" loading="lazy" decoding="async" />`,
    `<span class="shop-pick__body">`,
    `<span class="shop-pick__eyebrow">From the Edgeless shop</span>`,
    `<span class="shop-pick__title">${esc(pick.title)}</span>`,
    `<span class="shop-pick__meta">${esc(meta)}<span class="shop-pick__by">by ${esc(pick.creator)}</span></span>`,
    `<span class="shop-pick__why">${esc(pick.why)}</span>`,
    `<span class="shop-pick__cta">See it in the shop <span aria-hidden="true">→</span></span>`,
    `<span class="shop-pick__note">No account needed. US shipping included.</span>`,
    `</span>`,
    `</a>`,
    `</aside>`,
  ].join("");
}

function headingText(inner: string): string {
  return inner
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .trim();
}

/**
 * Insert the post's card directly before its configured <h2>. Fails closed:
 * if the post has no pick, or the heading is not found, the HTML is returned
 * unchanged.
 */
export function insertShopPick(html: string, postSlug: string): string {
  const pick = shopPickFor(postSlug);
  if (!pick) return html;
  const re = /<h2\b[^>]*>([\s\S]*?)<\/h2>/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    if (headingText(match[1]) === pick.beforeHeading) {
      return html.slice(0, match.index) + renderShopPickHtml(pick) + html.slice(match.index);
    }
  }
  return html;
}
