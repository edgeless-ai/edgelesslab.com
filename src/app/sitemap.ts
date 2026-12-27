import type { MetadataRoute } from 'next';
import { projects, experiments, products } from '@/lib/data';
import { posts } from '@/lib/blog';
import { productContent } from '@/lib/product-content';
import { getFieldNotes } from '@/lib/field-notes.server';
import { researchFieldNotes } from '@/lib/research-field-notes';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPages: MetadataRoute.Sitemap = [
    { url: "https://edgelesslab.com/play/" },
    { url: "https://edgelesslab.com/play/move-like-a-bug/" },
    {
      url: 'https://edgelesslab.com/',
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: 'https://edgelesslab.com/projects/',
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: 'https://edgelesslab.com/lab/',
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: 'https://edgelesslab.com/field-index/',
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: 'https://edgelesslab.com/products/',
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: 'https://edgelesslab.com/services/private-ai-systems/',
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: 'https://edgelesslab.com/blog/',
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: 'https://edgelesslab.com/knowledge/',
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: 'https://edgelesslab.com/field-notes/',
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: 'https://edgelesslab.com/total-serialism/field-notes/index.html',
      lastModified: new Date('2026-05-05'),
      changeFrequency: 'monthly',
      priority: 0.85,
    },
    {
      url: 'https://edgelesslab.com/series/agentic-os/',
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: 'https://edgelesslab.com/demos/nga/',
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: 'https://edgelesslab.com/support/',
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: 'https://edgelesslab.com/blog/soul-memo/',
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: 'https://edgelesslab.com/blog/soul-memo/mark-cuban-effort/',
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: 'https://edgelesslab.com/agents/',
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.85,
    },
    {
      url: 'https://edgelesslab.com/about/',
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: 'https://edgelesslab.com/privacy/',
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: 'https://edgelesslab.com/terms/',
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: 'https://edgelesslab.com/rev-photomerge-privacy/',
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.4,
    },
  ];

  const projectPages: MetadataRoute.Sitemap = projects.map((project) => ({
    url: `https://edgelesslab.com/projects/${project.slug}/`,
    lastModified: new Date(),
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  const experimentPages: MetadataRoute.Sitemap = experiments.map((experiment) => ({
    url: `https://edgelesslab.com/lab/${experiment.slug}/`,
    lastModified: new Date(),
    changeFrequency: 'monthly',
    priority: 0.6,
  }));

  const blogPages: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `https://edgelesslab.com/blog/${post.slug}/`,
    lastModified: new Date(post.date),
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  const productPages: MetadataRoute.Sitemap = products
    .filter((p) => p.slug && !p.comingSoon && productContent[p.slug])
    .map((product) => ({
      url: `https://edgelesslab.com/products/${product.slug}/`,
      lastModified: new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.85,
    }));

  const fieldNotePages: MetadataRoute.Sitemap = getFieldNotes().map((note) => ({
    url: `https://edgelesslab.com/creative-demos/${note.slug}/`,
    lastModified: note.published ? new Date(note.published) : new Date(),
    changeFrequency: 'monthly',
    priority: note.curated ? 0.7 : 0.55,
  }));

  const liaPages: MetadataRoute.Sitemap = [
    { url: 'https://edgelesslab.com/lia/', lastModified: new Date(), changeFrequency: 'monthly' as const, priority: 0.9 },
    { url: 'https://edgelesslab.com/lia/read/', lastModified: new Date(), changeFrequency: 'monthly' as const, priority: 0.8 },
    { url: 'https://edgelesslab.com/lia/founding-text/', lastModified: new Date('2026-11-25'), changeFrequency: 'monthly' as const, priority: 0.7 },
    { url: 'https://edgelesslab.com/lia/building-an-instrument-that-can-say-no/', lastModified: new Date('2026-11-18'), changeFrequency: 'monthly' as const, priority: 0.7 },
    { url: 'https://edgelesslab.com/lia/record/', lastModified: new Date(), changeFrequency: 'monthly' as const, priority: 0.8 },
    { url: 'https://edgelesslab.com/lia/changes/', lastModified: new Date(), changeFrequency: 'monthly' as const, priority: 0.7 },
  ];

  const sitemap = [
    ...liaPages,
    ...staticPages.filter((p) => !p.url?.startsWith('https://edgelesslab.com/lia/')),
    ...researchFieldNotes.map((note) => ({
      url: `https://edgelesslab.com${note.href}`,
      lastModified: new Date(note.date),
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
    ...projectPages,
    ...experimentPages,
    ...blogPages,
    ...productPages,
    ...fieldNotePages,
  ];

  const seen = new Set<string>();
  return sitemap.filter((p) => (seen.has(p.url) ? false : (seen.add(p.url), true)));
}
