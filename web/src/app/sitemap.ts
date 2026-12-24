import type { MetadataRoute } from 'next';
import { CATS } from '@/lib/documents/shared';
import { DOCS } from '@/lib/documents/registry';
import { SITE_URL } from '@/lib/site';
import { indexedToolPaths } from '@/lib/tools/registry';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const u = (p: string, priority: number) => ({ url: SITE_URL + p, priority });
  return [
    u('/', 1),
    u('/dokumen/', 0.9),
    ...CATS.map(([k]) => u(`/dokumen/${k}/`, 0.7)),
    u('/template/', 0.8),
    ...DOCS.map((D) => u(`/buat/${D.slug}/`, 0.9)),
    ...indexedToolPaths().map((p) => u(p, 0.8)),
    u('/tentang/', 0.4),
    u('/privasi/', 0.3),
    u('/syarat/', 0.3),
    u('/cookie/', 0.3),
  ];
}
