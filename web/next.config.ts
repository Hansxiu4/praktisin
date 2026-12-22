import type { NextConfig } from 'next';

/* Situs statis: semua halaman diekspor ke folder out/ dan bisa dilayani server statis mana pun.
   NEXT_PUBLIC_BASE_PATH (mis. /praktisin untuk GitHub Pages proyek) memindahkan situs ke subpath;
   kosongkan untuk berjalan di root domain (npm start lokal, domain sendiri). */
const base = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/+$/, '');

const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  basePath: base,
  assetPrefix: base || undefined,
  images: { unoptimized: true },
  poweredByHeader: false,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
