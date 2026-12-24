/* Daftar tools (/tools/<slug>/). Hanya metadata ringan: aman untuk pencarian dan navigasi.
   Komponen tool dipetakan di components/tools/ToolView.tsx dan panduannya di lib/tools/guides.ts, jadi berkas ini hanya
   boleh memakai `import type`. Tool yang belum ada tidak didaftarkan, juga tidak sebagai "segera hadir". */
import type { IconKey } from '@/components/Icon';
import type { ColorKey } from '@/lib/documents/types';

export type FileKind = 'pdf' | 'jpg' | 'png' | 'webp' | 'xlsx' | 'csv';

export interface ToolDef {
  /** tetap, tidak ikut berubah bila slug berubah */
  id: string;
  /** /tools/<slug>/ */
  slug: string;
  /** false: tidak ada halaman, tautan, pencarian, atau sitemap */
  live: boolean;
  name: string;
  /** breadcrumb dan kartu */
  short: string;
  desc: string;
  /** sinonim pencarian */
  keys: string;
  icon: IconKey;
  col: ColorKey;
  group: 'teks' | 'pdf' | 'qr' | 'massal';
  /** docs juga menampilkan tautan ke tool ini di panduan dokumennya */
  rel: { tools: string[]; docs: string[] };
  /** hanya untuk tool yang menerima file */
  accept?: { kinds: FileKind[]; maxFiles: number; maxFileBytes: number; maxTotalBytes: number };
}

const ALL_TOOLS: ToolDef[] = [
  {
    id: 'terbilang', slug: 'terbilang-rupiah', live: true, name: 'Terbilang Rupiah', short: 'Terbilang Rupiah', icon: 'spell-check', col: 'teal', group: 'teks',
    desc: 'Ubah angka menjadi tulisan huruf untuk kuitansi, invoice, dan cek.',
    keys: 'angka huruf kata ejaan nominal uang konversi pengubah sen',
    rel: { tools: [], docs: ['kuitansi'] },
  },
  {
    id: 'whatsapp', slug: 'link-whatsapp', live: true, name: 'Link WhatsApp', short: 'Link WhatsApp', icon: 'link', col: 'orange', group: 'teks',
    desc: 'Buat link wa.me dengan pesan pembuka, supaya pelanggan bisa langsung menghubungimu.',
    keys: 'wa wa.me chat tautan nomor hp pesan otomatis pelanggan',
    rel: { tools: ['qr'], docs: ['invoice'] },
  },
  {
    id: 'qr', slug: 'qr-code', live: true, name: 'QR Code Generator', short: 'QR Code', icon: 'qr-code', col: 'violet', group: 'qr',
    desc: 'Buat QR untuk link, teks, WhatsApp, atau WiFi, lalu unduh sebagai PNG, SVG, atau PDF.',
    keys: 'barcode kode batang pindai scan wifi tautan menu stiker cetak',
    rel: { tools: ['whatsapp'], docs: [] },
  },
];

export const TOOLS: ToolDef[] = ALL_TOOLS.filter((t) => t.live);

export const getToolBySlug = (slug: string): ToolDef | undefined => TOOLS.find((t) => t.slug === slug);
export const toolHref = (t: ToolDef): string => `/tools/${t.slug}/`;
export const toolsForDoc = (docId: string): ToolDef[] => TOOLS.filter((t) => t.rel.docs.includes(docId));

/** Breadcrumb halaman tool: dipakai tampilan dan data terstruktur BreadcrumbList. */
export const toolCrumbs = (t: ToolDef): [string, string?][] => [['Beranda', '/'], ['Tools', '/tools/'], [t.short]];

/** Halaman daftar /tools/ baru ditautkan (navbar, menu HP, beranda) dan diindeks bila isinya cukup. */
export const MIN_PUBLIC = 3;
export const toolsPublic = (L: ToolDef[] = TOOLS): boolean => L.length >= MIN_PUBLIC;
/** Alamat tools untuk sitemap. */
export const indexedToolPaths = (L: ToolDef[] = TOOLS): string[] => [...(toolsPublic(L) ? ['/tools/'] : []), ...L.map(toolHref)];
