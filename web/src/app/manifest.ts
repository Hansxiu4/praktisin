import type { MetadataRoute } from 'next';
import { BASE_PATH, SITE_DESC } from '@/lib/site';

export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Praktisin — generator dokumen',
    short_name: 'Praktisin',
    description: SITE_DESC,
    lang: 'id',
    start_url: BASE_PATH + '/',
    scope: BASE_PATH + '/',
    display: 'standalone',
    background_color: '#FFFFFF',
    theme_color: '#4F46E5',
    icons: [
      { src: BASE_PATH + '/icon.svg', type: 'image/svg+xml', sizes: 'any' },
      { src: BASE_PATH + '/icon-192.png', type: 'image/png', sizes: '192x192' },
      { src: BASE_PATH + '/icon-512.png', type: 'image/png', sizes: '512x512' },
    ],
  };
}
