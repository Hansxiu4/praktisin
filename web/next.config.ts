import type { NextConfig } from 'next';
import { PHASE_PRODUCTION_BUILD } from 'next/constants';

/* Situs statis: semua halaman diekspor ke folder out/ dan bisa dilayani server statis mana pun.
   NEXT_PUBLIC_BASE_PATH (mis. /praktisin untuk GitHub Pages proyek) memindahkan situs ke subpath;
   kosongkan untuk berjalan di root domain (npm start lokal, domain sendiri). */
const base = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/+$/, '');

/** Alamat situs tertanam di canonical, Open Graph, sitemap, dan robots. Tanpa pemeriksaan ini, build CI yang lupa
    mengisinya tetap berhasil dan menerbitkan situs beralamat localhost. */
const checkSiteUrl = () => {
  const v = (process.env.NEXT_PUBLIC_SITE_URL || '').trim();
  const fail = (m: string) => {
    throw new Error(`NEXT_PUBLIC_SITE_URL ${m} Isi dengan alamat lengkap situs, mis. https://hansxiu4.github.io/praktisin`);
  };
  if (!v) fail('wajib diisi saat build di CI.');
  if (/localhost/i.test(v)) fail(`tidak boleh memuat localhost saat build di CI (sekarang "${v}").`);
  if (!URL.canParse(v)) fail(`bukan alamat yang sah (sekarang "${v}").`);
  if (new URL(v).protocol !== 'https:') fail(`harus memakai https saat build di CI (sekarang "${v}").`);
};
/** GitHub Actions dan layanan CI lain mengisi CI=true. */
const isCI = () => !!process.env.CI && !/^(false|0)$/i.test(process.env.CI);

const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  basePath: base,
  assetPrefix: base || undefined,
  images: { unoptimized: true },
  poweredByHeader: false,
  turbopack: {
    resolveAlias: {
      // Versi satu berkas dari paket yang sama. Dari modul terpisahnya, Turbopack membuat dua salinan kelas di Worker dan `instanceof` gagal.
      mediabunny: './node_modules/mediabunny/dist/bundles/mediabunny.mjs',
      // libheif.js menyebut modul Node di cabang yang tidak pernah berjalan di browser
      ...Object.fromEntries(['fs', 'path', 'crypto'].map((m) => [m, { browser: './src/lib/tools/gambar/kosong.ts' }])),
      // flashraw hanya berjalan di browser; pintu masuk Node-nya tidak bisa dibundel untuk render HTML
      flashraw: './node_modules/flashraw/dist/browser.js',
      // varian GPU dan multi-utas tidak pernah dimuat (init memakai threads: false), jadi 16 MB-nya tidak ikut terbit
      ...Object.fromEntries(['gpu', 'threads', 'threads_jxl'].map((v) => [`./flashraw_simd_${v}.wasm`, './src/lib/tools/gambar/kosong.ts'])),
    },
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

const config = (phase: string): NextConfig => {
  if (phase === PHASE_PRODUCTION_BUILD && isCI()) checkSiteUrl();
  return nextConfig;
};

export default config;
