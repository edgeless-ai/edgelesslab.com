"use client";

import { ArrowUpRight } from "lucide-react";
import { captureCookielessEvent } from "@/lib/analytics-consent";

export interface ShopEdition {
  slug: string;
  title: string;
  kindLabel: string;
  price: string;
  note: string;
}

const EDITIONS_BY_CONTEXT: Record<string, ShopEdition[]> = {
  "chladni-visualizer": [
    {
      slug: "sub-1a2d14bfb8b1",
      title: "Orrery // Cobalt",
      kindLabel: "11×14 Matte Poster",
      price: "$30",
      note: "Archival geometric standing-wave & orbital line print.",
    },
    {
      slug: "nous-research-poster",
      title: "Nous Research Star Chart",
      kindLabel: "11×14 Matte Poster",
      price: "$30",
      note: "High-contrast technical diagram print on enhanced matte stock.",
    },
  ],
  "total-serialism": [
    {
      slug: "sub-55edc22c0735",
      title: "Monolith",
      kindLabel: "11×14 Matte Poster",
      price: "$30",
      note: "Algorithmic structural study, printed to order.",
    },
    {
      slug: "sub-230123a63fb9",
      title: "True North",
      kindLabel: "11×14 Matte Poster",
      price: "$30",
      note: "Minimal geometric coordinate print.",
    },
  ],
  "crt-shader-webgl-crt": [
    {
      slug: "dogfood-14.png",
      title: "Interior Of A Faraday Cage Room",
      kindLabel: "Heavyweight Tee",
      price: "$36",
      note: "Lab hardware aesthetic, printed to order.",
    },
    {
      slug: "dogfood-08.png",
      title: "Vintage Technical Diagram",
      kindLabel: "Heavyweight Tee",
      price: "$36",
      note: "Monochrome schematic print for shader & systems builders.",
    },
  ],
  "generative-art-pen-plotters": [
    {
      slug: "sub-71589cb835e2",
      title: "Caduceus Orrery",
      kindLabel: "11×14 Matte Poster",
      price: "$30",
      note: "Fine-line mathematical engraving print.",
    },
    {
      slug: "sub-b82387881377",
      title: "Codex Hermeticum // Caduceus",
      kindLabel: "11×14 Matte Poster",
      price: "$30",
      note: "Line-art edition from the Edgeless studio catalog.",
    },
  ],
};

const DEFAULT_EDITIONS: ShopEdition[] = [
  {
    slug: "hermes-agent-tshirt",
    title: "All I Got Was This Lousy T-Shirt",
    kindLabel: "Heavyweight Tee",
    price: "$36",
    note: "From the Edgeless autonomous agent studio.",
  },
  {
    slug: "nous-research-poster",
    title: "Nous Research Star Chart",
    kindLabel: "11×14 Matte Poster",
    price: "$30",
    note: "Enhanced matte archival print, shipped from the US.",
  },
];

interface ShopArtifactCalloutProps {
  sourceSlug: string;
  sourceType: "blog" | "lab";
  compact?: boolean;
  heading?: string;
}

export function ShopArtifactCallout({
  sourceSlug,
  sourceType,
  compact = false,
  heading = "Physical editions from the studio",
}: ShopArtifactCalloutProps) {
  const items = EDITIONS_BY_CONTEXT[sourceSlug] ?? DEFAULT_EDITIONS;
  const utm = `utm_source=edgelesslab&utm_medium=contextual_cta&utm_campaign=${encodeURIComponent(sourceSlug)}`;

  const onShopClick = (targetSlug: string, slot: string) => {
    void captureCookielessEvent("shop_cta_clicked", {
      source_page: `/${sourceType}/${sourceSlug}/`,
      source_type: sourceType,
      source_slug: sourceSlug,
      target_slug: targetSlug,
      cta_slot: slot,
    });
  };

  if (compact) {
    return (
      <div
        className="rounded-xl border p-6"
        style={{
          background: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <h2
          className="text-xs font-mono uppercase tracking-[0.12em] mb-4"
          style={{ color: "var(--accent)" }}
        >
          {heading}
        </h2>
        <div className="space-y-3">
          {items.map((item) => (
            <a
              key={item.slug}
              href={`https://shop.edgelesslab.com/d/${encodeURIComponent(item.slug)}/?${utm}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onShopClick(item.slug, "lab_sidebar")}
              className="block rounded-lg border p-3 transition-colors hover:border-white/25"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[13px] font-medium" style={{ color: "var(--text-primary)" }}>
                  {item.title}
                </span>
                <span className="text-xs font-mono" style={{ color: "var(--accent)" }}>
                  {item.price}
                </span>
              </div>
              <div className="text-[11px] font-mono mt-0.5" style={{ color: "var(--text-tertiary)" }}>
                {item.kindLabel}
              </div>
            </a>
          ))}
        </div>
        <a
          href={`https://shop.edgelesslab.com/?${utm}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onShopClick("catalog", "lab_sidebar_all")}
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-mono underline hover:no-underline"
          style={{ color: "var(--accent)" }}
        >
          Browse Edgeless Shop <ArrowUpRight size={12} />
        </a>
      </div>
    );
  }

  return (
    <section className="mt-12 pt-8 border-t" style={{ borderColor: "var(--border-subtle)" }}>
      <div className="flex items-baseline justify-between gap-4 mb-4">
        <h2
          className="text-xs font-mono uppercase tracking-[0.12em]"
          style={{ color: "var(--accent)" }}
        >
          {heading}
        </h2>
        <a
          href={`https://shop.edgelesslab.com/?${utm}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onShopClick("catalog", "blog_footer_all")}
          className="inline-flex items-center gap-1 text-xs font-mono underline hover:no-underline"
          style={{ color: "var(--text-secondary)" }}
        >
          All editions <ArrowUpRight size={12} />
        </a>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {items.map((item) => (
          <a
            key={item.slug}
            href={`https://shop.edgelesslab.com/d/${encodeURIComponent(item.slug)}/?${utm}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onShopClick(item.slug, "blog_footer")}
            className="block rounded-lg border p-4 transition-colors hover:border-white/25"
            style={{
              background: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex items-baseline justify-between gap-2 mb-1">
              <span className="text-[10px] font-mono uppercase tracking-[0.12em]" style={{ color: "var(--accent)" }}>
                {item.kindLabel}
              </span>
              <span className="text-xs font-mono font-medium" style={{ color: "var(--text-primary)" }}>
                {item.price}
              </span>
            </div>
            <div className="text-sm font-semibold mb-1" style={{ color: "var(--text-primary)" }}>
              {item.title}
            </div>
            <p className="text-xs" style={{ color: "var(--text-tertiary)", lineHeight: 1.5 }}>
              {item.note}
            </p>
          </a>
        ))}
      </div>
    </section>
  );
}
