import type { BlogPost } from "./blog-types";

export const shopAuditPost: BlogPost = {
  slug: "auditing-our-autonomous-merch-store",
  title: "Auditing Our Autonomous Merch Store: State-Tax Floors, EOL Vision Models, and 82% Synthetic Traffic",
  description:
    "What happens when you run a forensic full-stack audit of an agent-operated Stripe + Printful storefront before pushing traffic: six silent production bugs and the exact math that fixed them.",
  date: "2026-12-11",
  tags: ["AI Agents", "E-Commerce", "Engineering", "Postmortem"],
  readTime: "7 min",
  content: `
When you build a small e-commerce storefront with AI agents—Stripe Checkout, Printful print-on-demand, a multi-model vision curation panel, and PostHog analytics—everything looks green on paper right up until you audit the live production bytes.

Before pushing new traffic to \`shop.edgelesslab.com\`, we ran a read-only forensic audit across Stripe LIVE, Printful v2, PostHog, and our FastAPI + Cloudflare Pages codebase. We didn't find one big outage. We found **six quiet failure modes** that were silently breaking checkout, hiding conversion data, and mispricing the catalog.

Here is the exact breakdown of what broke, why it happened, and how we fixed it.

## 1. The Oregon vs. Washington Sales-Tax Trap (7/8 Posters Failing Checkout)

Our backend refuses to lose money on any order. Before creating a Stripe Checkout session, \`/checkout\` calls Printful's live \`estimate-costs\` endpoint for the buyer's exact shipping address and runs the result through a strict server-side floor:

\`\`\`text
floor = ceil((provider_cost + royalty + max($5.00, 10%) + 5%_reserve + $0.30) / 0.971)
\`\`\`

Our 11×14 matte posters (Printful product \`1\`, variant \`14125\`) were listed at **$28**. In Oregon and Alaska (0% sales tax), Printful's landed cost was **$15.22** → floor **$27.71** → checkout passed.

In California ($16.33), Texas ($16.47), and Washington/New York ($16.57), sales tax pushed the exact same poster's floor to **$29.19–$29.52**. Seven of eight poster checkouts hit \`400 price_below_cost\`.

Meanwhile, our **$48** hoodies had a worst-case Printful landed cost of **$46.69**—meaning every hoodie order before our pricing audit would have lost money after Stripe fees. And applying a flat **$5.00** minimum contribution plus an 18% creator royalty to a **$7.88** single 3×3 sticker produced an unsellable **$18.00** single-sticker price floor.

**The fix:**
- **Posters:** Priced at **$30** (clears worst-case WA/NY floor $29.52).
- **House-owned designs:** Waived the 18% external-creator royalty reserve when no external creator payout exists (\`identity_verified=false\`), dropping house hoodies cleanly from **$74 → $62** (still well above the $57.26 WA house floor).
- **Stickers:** Retired the unsellable $18 single 3×3 stickers and switched to **Printful Product \`505 / 12917\` A5 Kiss-Cut Sticker Sheets (5.83" × 8.27", 6 decals per sheet)** at **$24** ($4/sticker). Live Printful WA landed cost is **$10.94**, leaving **+$10.86 net** on house sheets and **+$6.55 net** after 18% creator royalty.

## 2. Stale \`catalog.json\` & JSON-LD Price Mismatch

Even after our backend prices were updated, a live check of \`shop.edgelesslab.com/d/<slug>/\` revealed that all 92 prerendered Product JSON-LD pages and \`public/catalog.json\` were still stuck on an old November snapshot—advertising **$28 posters, $10 stickers, and $48 hoodies** while the React app and Stripe Checkout charged the new prices.

**The fix:** Synced \`public/catalog.json\` across every SKU and added a build-time parity assertion in \`generate_product_pages.py\` so the frontend build fails immediately if static JSON-LD ever drifts from \`listing-prices.json\`.

## 3. Manual-Approval POD vs. the Webhook Retry Storm

Our hard operational rule is **no payment card stored on file at Printful or Printify**—paid Stripe orders should create a Printful draft, ping the owner, and wait for manual checkout.

In live production, however, the Stripe webhook handler called \`pf.confirm_order()\` on every \`live_paid\` event. Without a stored card, confirmation failed, causing the handler to mark the created draft \`fulfill_failed = True, retryable = True\` and return **HTTP 500** to Stripe—triggering a 72-hour retry storm and suppressing customer confirmation emails.

**The fix:** Added an explicit \`SHOP_PRINTFUL_MANUAL_APPROVAL=true\` mode that creates the Printful draft only, persists a \`manual_fulfillment_queue\` record in R2, returns \`200 OK\` to Stripe, sends an owner approval ping, and skips \`confirm_order()\`.

## 4. Three Silent \`410 Gone\` Models & a Quorum-Count Validator Bug

Every new submission is screened by an ensemble of vision models on NVIDIA NIM. Auditing production showed that **3 of the 4 models in \`CURATOR_PANEL\` had reached EOL (HTTP 410 Gone)**, silently turning a multi-model panel into a single voter—and conflating 0-vote outages with artistic rejection (\`quarantined\`).

Worse, an independent review of the private-draft screen branch caught a subtle consumer bug: \`_require_screen()\` checked \`len(votes) >= 3\` and \`len(set(models)) >= 3\` without validating the contents of each vote. Six adversarial durable-sidecar payloads—including \`votes = [null, null, null]\`, duplicate voters, \`score = 999\`, stringified \`policy_ok = "false"\`, and unanimous rejections stamped with \`verdict = "premium"\`—bypassed approval.

**The fix:** Replaced the 3 EOL models with live-probed replacements, separated outages (\`unrated\`) from rejections (\`quarantined\`), and wrote \`validate_screen_receipt()\` to strictly validate every vote's types, current-panel membership, uniqueness, \`panel_fingerprint\`, IP-keyword backstop, and recomputed aggregate verdict before approval or publication.

## 5. 82% of Our "Shop Visitors" Were Lighthouse & Scrapers

PostHog reported **274 unique visitors** on \`shop.edgelesslab.com\` over 11 weeks. Breaking them down by viewport, OS, and city told a very different story:

- **92 visitors:** Chrome / Android / \`412px\` in Portland (our own local mobile Lighthouse audit cron).
- **90 visitors:** Chrome / Linux / \`1920px\` in Buffalo (89 on a single day — an automated sweep).
- **45+ visitors:** \`null/null\` \`1800px\` and \`800px\` headless Chromium runs.

Meanwhile, \`edgelesslab.com\` was quietly pulling real Google and ChatGPT organic traffic to our interactive lab demos (\`/lab/chladni-visualizer/\`, \`/lab/total-serialism/\`, \`/blog/crt-shader-webgl-crt/\`, \`/blog/generative-art-pen-plotters/\`)—but **zero** blog or lab pages had contextual links to \`shop.edgelesslab.com\`.

**The fix:** Added automated-browser suppression to custom conversion events, added server-side \`checkout_session_created\` and \`order_paid\` PostHog events (so ad blockers can't hide revenue), rebuilt our funnel specs around events that actually fire, and added contextual studio edition cards directly onto every blog post and interactive lab page.

## 6. Knowing When to Sunset a Channel (Etsy)

We checked our Etsy shop (\`LineFields\`) via Etsy Open API v3: **21 listings, 12 lifetime views, 1 favourite, $0 revenue**, and 12 expired listings waiting for renewal fees. Rather than burning time and renewal fees maintaining a split-brand marketplace with zero traction, we sunset Etsy renewals ($0 spend) and began consolidating physical editions directly on \`edgelesslab.com\` and \`shop.edgelesslab.com\`.

---

If you're building agent-assisted commerce pipelines, the takeaway is simple: **treat every pricing rule, model panel, webhook guard, and analytics dashboard as guilty until proven against live bytes.**
`,
};
