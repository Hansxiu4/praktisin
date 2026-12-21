/* Konstanta dan pembangun skema yang dipakai bersama oleh semua jenis dokumen. */
import { CUR } from '@/lib/engine/format';
import type { DocData } from '@/lib/engine/doc';
import type { CategoryKey, ColorKey, Field, Section, StyleKey, Template } from './types';

export const C: Record<ColorKey, string> = {
  indigo: '#4F46E5', navy: '#1E3A8A', teal: '#0F766E', emerald: '#047857', maroon: '#9F1239', orange: '#C2410C', violet: '#6D28D9', black: '#111827',
};

export const ACCENTS: [string, string][] = [
  ['Indigo', C.indigo], ['Biru tua', C.navy], ['Toska', C.teal], ['Hijau', C.emerald], ['Marun', C.maroon], ['Oranye', C.orange], ['Ungu', C.violet], ['Hitam', C.black],
];

/** [kunci, nama panjang, nama pendek] */
export const CATS: [CategoryKey, string, string][] = [
  ['bisnis', 'Dokumen Bisnis', 'Bisnis'],
  ['pekerjaan', 'Dokumen Pekerjaan', 'Pekerjaan'],
  ['pendidikan', 'Dokumen Pendidikan', 'Pendidikan'],
  ['administrasi', 'Dokumen Administrasi', 'Administrasi'],
];

export const STYLES: Record<StyleKey, string> = {
  minimal: 'Minimal', modern: 'Modern', corporate: 'Corporate', classic: 'Classic', elegant: 'Elegant', formal: 'Formal',
};

/** Nama warna untuk sebuah aksen (dipakai sebagai kelas c-*). */
export const colorKeyOf = (a: string): ColorKey => (Object.keys(C) as ColorKey[]).find((k) => C[k] === a) || 'indigo';

export const lines = (...a: unknown[]): string[] => a.filter((x) => x && String(x).trim()) as string[];

export const f = (k: string, l: string, t: Field['t'] = 'text', o: Partial<Field> = {}): Field => ({ k, l, t, ...o });
export const ph = 'Contoh: ';

export const fBiz = (o: { t?: string; n?: string; pic?: boolean } = {}): Section => ({
  id: 'biz', t: o.t || 'Informasi bisnis', i: 'building-2',
  f: [
    f('logo', 'Logo', 'image', { h: 'PNG atau JPG, maksimal 5 MB. Diproses di perangkatmu.' }),
    f('biz', o.n || 'Nama bisnis atau perusahaan', 'text', { r: 1, p: ph + 'Studio Karya Nusantara', max: 80 }),
    ...(o.pic ? [f('bizPic', 'Nama penanggung jawab', 'text', { more: 1, p: 'Nama lengkap', max: 60 })] : []),
    f('bizAddr', 'Alamat', 'area', { p: 'Jalan, nomor, kota, kode pos', max: 160, rows: 2 }),
    f('bizPhone', 'Nomor WhatsApp', 'tel', { w: 1, p: '0812…', max: 30 }),
    f('bizEmail', 'Alamat email', 'email', { w: 1, more: 1, p: 'nama@bisnis.com', max: 60 }),
  ],
});

export const fCust = (t = 'Informasi pelanggan'): Section => ({
  id: 'cust', t, i: 'user-round',
  f: [
    f('custCo', 'Nama perusahaan', 'text', { w: 1, p: ph + 'PT Maju Bersama', max: 80, r1: 'cust' }),
    f('cust', 'Nama pelanggan', 'text', { w: 1, p: 'Nama kontak', max: 60 }),
    f('custAddr', 'Alamat', 'area', { p: 'Jalan, nomor, kota, kode pos', max: 160, rows: 2 }),
    f('custPhone', 'Nomor WhatsApp', 'tel', { w: 1, more: 1, p: '0813…', max: 30 }),
    f('custEmail', 'Email', 'email', { w: 1, more: 1, p: 'nama@perusahaan.com', max: 60 }),
  ],
});

export const fItems = (o: { t?: string; n?: string; p?: string; d?: string; nomoney?: boolean; tax?: boolean } = {}): Section => ({
  id: 'items', t: o.t || 'Daftar barang atau jasa', i: 'list',
  f: [
    {
      k: 'items', t: 'list', l: 'Item', add: 'Tambah Item', money: !o.nomoney,
      sub: [
        f('name', o.n || 'Nama barang atau jasa', 'text', { p: o.p || ph + 'Desain logo', r: 1, max: 120 }),
        f('desc', o.d || 'Deskripsi', 'text', { p: 'Rincian singkat', max: 200, opt: 1 }),
        f('qty', 'Jumlah', 'qty', { s: 1 }),
        f('unit', 'Satuan', 'text', { s: 1, p: 'pcs', max: 14 }),
        ...(o.nomoney ? [] : [f('price', 'Harga satuan', 'money', { s: 2 })]),
      ],
    },
    ...(o.nomoney ? [] : [{ k: 'sum', t: 'sum', tax: o.tax !== false } as Field]),
  ],
});

export const fSign = (o: Partial<Field> = {}): Field[] => [
  f('signer', 'Nama penandatangan', 'text', { w: 1, max: 60, p: 'Nama lengkap', ...o }),
  f('signImg', 'Gambar tanda tangan (opsional)', 'image', { sig: 1, h: 'PNG dengan latar transparan memberi hasil terbaik.' }),
];

export const CUR_FIELD = f('cur', 'Mata uang', 'select', { w: 1, o: Object.entries(CUR).map(([k, v]) => [k, `${k} — ${v[2]}`] as [string, string]) });

export const tpl = (id: string, name: string, st: StyleKey, accent: string, font = 'jakarta', hf?: string): Template => ({ id, name, st, accent, font, hf });

export const PAP: [string, string][] = [['A4', 'A4 (210 × 297 mm)'], ['F4', 'F4 (215 × 330 mm)'], ['Letter', 'Letter (216 × 279 mm)']];

/* ---------- Contoh data (fiktif) ---------- */
export const BIZ: DocData = { logo: { sample: 1 }, biz: 'Studio Karya Nusantara', bizPic: 'Raka Pradana', bizAddr: 'Jl. Cendana No. 18, Bandung 40115', bizPhone: '0812-5550-0142', bizEmail: 'halo@studiokarya.example' };
export const CUST: DocData = { cust: 'Dewi Lestari', custCo: 'PT Maju Bersama', custAddr: 'Jl. Merdeka Raya No. 45, Jakarta Pusat 10110', custPhone: '0813-5550-0187', custEmail: 'keuangan@majubersama.example' };
export const ITEMS = (): DocData[] => [
  { name: 'Desain Identitas Brand', desc: 'Logo, palet warna, dan panduan merek', qty: 1, unit: 'paket', price: 1500000 },
  { name: 'Desain Media Sosial', desc: 'Konten feed ukuran 1080 × 1350 px', qty: 5, unit: 'desain', price: 150000 },
  { name: 'Desain Kartu Nama', desc: 'Dua sisi, berkas siap cetak', qty: 1, unit: 'paket', price: 250000 },
];

export const SIGN_HINT = 'PNG dengan latar transparan memberi hasil terbaik.';
export const LOGO_HINT = 'PNG atau JPG, maksimal 5 MB. Diproses di perangkatmu.';
