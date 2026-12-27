import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { JsonLd } from "@/components/json-ld";
import { PostHogProvider } from "@/components/posthog-provider";
import { LandingMessageArrival } from "@/components/landing-message";
import { PerformancePreload } from "@/components/performance-preload";
import { ThemeProvider } from "@/components/theme-provider";
import dynamic from "next/dynamic";

const CommandPalette = dynamic(
  () => import("@/components/command-palette").then(m => ({ default: m.CommandPalette })),
  { loading: () => null }
);

const geistSans = localFont({
  src: "../fonts/Geist[wght].woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
  preload: false,
});

const geistMono = localFont({
  src: "../fonts/GeistMono[wght].woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
  display: "swap",
  fallback: ["ui-monospace", "monospace"],
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL('https://edgelesslab.com'),
  title: {
    default: 'Edgeless Lab | Systems, Field Notes, and Generative Work',
    template: '%s | Edgeless Lab',
  },
  description: 'A public research studio for autonomous software, generative systems, and physical artifacts. Working systems, Field Notes, and methods published in the open.',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://edgelesslab.com/',
    siteName: 'Edgeless Lab',
    title: 'Edgeless Lab | Systems, Field Notes, and Generative Work',
    description: 'A public research studio for autonomous software, generative systems, and physical artifacts.',
    images: [
      {
        url: '/og-image.webp',
        width: 1200,
        height: 630,
        alt: 'Edgeless Lab systems, Field Notes, and generative work',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Edgeless Lab | Systems, Field Notes, and Generative Work',
    description: 'A public research studio for autonomous software, generative systems, and physical artifacts.',
    images: ['/og-image.webp'],
  },
  alternates: {
    canonical: 'https://edgelesslab.com/',
    types: {
      'application/rss+xml': 'https://edgelesslab.com/feed.xml',
    },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
  icons: {
    icon: '/favicon.svg',
    apple: '/apple-touch-icon.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <PerformancePreload />
        <meta name="referrer" content="strict-origin-when-cross-origin" />
        {/* AgentReady AR-READ-07 / AR-FIND-04: agents reach llms.txt and the AI catalog by following links, rarely by guessing paths. */}
        <link rel="alternate" type="text/markdown" title="llms.txt" href="/llms.txt" />
        <link rel="ai-catalog" href="/.well-known/ai-catalog.json" />
        <meta httpEquiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' us.i.posthog.com us-assets.i.posthog.com gumroad.com https://assets.gumroad.com; connect-src 'self' us.i.posthog.com us-assets.i.posthog.com gumroad.com https://edgeless-ingest.djm-claude-assistant.workers.dev; img-src 'self' data: https:; style-src 'self' 'unsafe-inline' https://assets.gumroad.com; font-src 'self' https://assets.gumroad.com; frame-src 'self' gumroad.com https://edgelessai.gumroad.com https://marimo.edgelesslab.com;" />
        {/* Preconnect hints moved to PerformancePreload component for centralized management */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  const theme = localStorage.getItem('edgeless-theme');
                  const resolved = theme === 'light' || theme === 'dark' ? theme
                    : (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
                  document.documentElement.setAttribute('data-theme', resolved);
                  document.documentElement.style.colorScheme = resolved;
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        <JsonLd data={{
          "@context": "https://schema.org",
          "@type": "Organization",
          "name": "Edgeless Lab",
          "url": "https://edgelesslab.com",
          "description": "Public research studio for autonomous software, generative systems, and physical artifacts",
          "founder": { "@id": "https://edgelesslab.com/#david-murray" },
          "logo": "https://edgelesslab.com/favicon.svg",
          "sameAs": [
            "https://github.com/edgeless-ai?utm_source=edgelesslab&utm_medium=site",
            "https://edgelessai.gumroad.com",
            "https://huggingface.co/EdgelessLab",
            "https://linefields.etsy.com"
          ]
        }} />
        <JsonLd data={{
          "@context": "https://schema.org",
          "@type": "Person",
          "@id": "https://edgelesslab.com/#david-murray",
          "name": "David Murray",
          "url": "https://edgelesslab.com/about",
          "jobTitle": "Founder",
          "description": "AI builder and creative technologist. Founder of Edgeless Lab: agent systems, generative art, and developer tools.",
          "worksFor": {
            "@type": "Organization",
            "name": "Edgeless Lab",
            "url": "https://edgelesslab.com"
          },
          "sameAs": [
            "https://github.com/thedavidmurray?utm_source=edgelesslab&utm_medium=site",
            "https://huggingface.co/thedavidmurray",
            "https://linefields.etsy.com",
            "https://www.fxhash.xyz/u/thedavidmurray"
          ]
        }} />
        <JsonLd data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          "name": "Edgeless Lab",
          "url": "https://edgelesslab.com",
          "description": "A public research studio for autonomous software, generative systems, and physical artifacts.",
          "inLanguage": "en-US",
          "potentialAction": {
            "@type": "SearchAction",
            "target": "https://edgelesslab.com/search?q={search_term_string}",
            "query-input": "required name=search_term_string"
          }
        }} />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-full focus:text-sm focus:font-medium focus:text-white"
          style={{ background: "var(--accent)" }}
        >
          Skip to main content
        </a>
        <PostHogProvider>
          <LandingMessageArrival />
          <ThemeProvider>
            {children}
          </ThemeProvider>
        </PostHogProvider>
        <CommandPalette />
      </body>
    </html>
  );
}
