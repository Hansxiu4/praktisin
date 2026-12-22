/* Konfigurasi situs dari variabel lingkungan (dibaca saat build). */
import type { Metadata } from 'next';

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');
/** Subpath situs (mis. /praktisin di GitHub Pages), kosong bila di root. Sama dengan basePath next.config. */
export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/+$/, '');
export const CONTACT_EMAIL = (process.env.NEXT_PUBLIC_CONTACT_EMAIL || '').trim();
export const SITE_NAME = 'Praktisin';
export const SITE_DESC = 'Buat invoice, kuitansi, surat penawaran, CV, dan dokumen lain langsung dari browser, lalu unduh sebagai PDF.';

/** Gambar pratinjau tautan (app/og.png/route.tsx). url relatif terhadap metadataBase, jadi ikut subpath. */
export const OG_IMAGE = { url: '/og.png', width: 1200, height: 630, alt: 'Praktisin, generator dokumen online', type: 'image/png' };
/** Open Graph per halaman. Objek openGraph di halaman menggantikan milik layout seluruhnya, jadi gambar, jenis,
    bahasa, dan nama situs selalu disertakan di sini. */
export const og = (o: { title: string; url: string; description?: string }): Metadata['openGraph'] =>
  ({ type: 'website', locale: 'id_ID', siteName: SITE_NAME, images: [OG_IMAGE], ...o });

/** Pertanyaan umum. Jawaban dengan tautan memakai penanda [[teks|/tautan/]]. Dipakai juga untuk data terstruktur. */
export const FAQ: [string, string][] = [
  ['Apakah Praktisin gratis digunakan?', 'Ya, kamu dapat menggunakan generator dokumen dasar dan mengunduh hasilnya secara gratis.'],
  ['Apakah saya harus membuat akun?', 'Tidak. Kamu dapat langsung membuat dokumen tanpa perlu mendaftar.'],
  ['Apakah dokumen dapat diunduh dalam format PDF?', 'Ya. Dokumen yang sudah selesai dapat diunduh dalam format PDF dan dicetak sesuai kebutuhan.'],
  ['Apakah saya bisa menambahkan logo perusahaan?', 'Ya. Kamu dapat menambahkan logo pada template dokumen yang mendukung kustomisasi.'],
  ['Apakah Praktisin bisa digunakan melalui HP?', 'Ya. Praktisin dirancang agar dapat digunakan melalui smartphone, tablet, dan komputer.'],
  ['Bagaimana cara mengubah informasi dokumen?', 'Kamu dapat mengubah data pada formulir dan melihat hasil perubahannya secara langsung sebelum mengunduh dokumen.'],
  ['Bagaimana Praktisin mengelola data dokumen saya?', 'Pelajari cara kami memproses dan mengelola data melalui halaman [[Kebijakan Privasi|/privasi/]].'],
];

export const faqPlain = (a: string) => a.replace(/\[\[([^|\]]+)\|[^\]]+\]\]/g, '$1');
