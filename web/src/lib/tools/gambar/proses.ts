/* Pekerjaan berat tool gambar. Dijalankan di Web Worker (gambar.worker.ts), atau di halaman bila OffscreenCanvas tidak
   tersedia (klien.ts). Satu gambar pada satu waktu; canvas dan ImageBitmap dilepas segera. Resolusi tidak pernah
   diturunkan: bila perangkat tidak sanggup, file itu dinyatakan gagal. */
import type { Hal } from '../atur/halaman';
import type { FilePdf } from '../atur/pdf';
import type { InfoPdf } from '../gabung/pdf';
import type { HasilKecil, MutuPdf } from '../kecil/teks';
import type { DocState } from '@/lib/documents/types';
import type { CaraMassal, HasilMassal } from '../massal/buat';
import type { Orang } from '../massal/susun';
import type { InfoTabel } from '../massal/tabel';
import type { OpsiCap } from '../nomor/teks';
import type { Entri, FileZip } from '../zip/zip';
import { masalahFile } from './batas';
import { kodekan, lepas, lukis, MAKS_SISI_JPG, periksaHasil, perkecil, TIPE } from './kanvas';
import type { HasilKompres, OpsiKompres } from './kompres-proses';
import { GalatFile, kenali, latin, tolak, type Byte, type Pindah } from './jenis';
import { namaHasil } from './nama';
import { susunPdf, type OpsiPdf } from './pdf';
import { bacaGambar, type Gambar } from './periksa';
import { adaTransparan } from './png';
import { gambarDng, gambarHeic } from './sumber';
import type { HasilPasFoto, OpsiPasFoto, OpsiUkur } from './ukur-proses';

/** Untuk apa file diperiksa: menjadi JPG, PNG, atau PDF, atau tool pengubah jenis tertentu. */
export type Tujuan = 'jpg' | 'png' | 'pdf' | 'kompres' | 'ukur' | 'pasfoto' | Pindah;
/** `kamera`: untuk DNG, pakai JPG buatan kamera di dalamnya */
export interface OpsiUbah { ke: 'jpg' | 'png'; kualitas: number; latar: string; kamera?: boolean }
export interface Info { jenis: Gambar['jenis']; w: number; h: number; transparan: boolean; catatan: string[]; kamera?: [number, number] }
export interface HasilUbah { nama: string; blob: Blob; w: number; h: number; asal: string; sebelum: number; catatan: string }
export interface Gagal { nama: string; pesan: string }
export type Perintah =
  | { apa: 'periksa'; file: File; tujuan: Tujuan }
  | { apa: 'ubah'; files: File[]; opsi: OpsiUbah }
  | { apa: 'pdf'; files: File[]; opsi: OpsiPdf; kamera?: boolean }
  | { apa: 'periksaGabung'; file: File; sandi?: string }
  /** `halaman`: nomor halaman terpilih mulai dari 0, untuk PDF */
  | { apa: 'gabung'; files: { nama: string; isi: Blob; halaman?: number[] }[] }
  /** `skala`: pengurangan resolusi yang dipilih pengguna */
  | { apa: 'kompres'; files: { name: string; file: File; skala?: number }[]; opsi: OpsiKompres }
  | { apa: 'periksaPdf'; file: File; sandi?: string; utuh?: boolean }
  | { apa: 'aturPdf'; files: { name: string; isi: Blob }[]; bagian: Hal[][] }
  /** `letak`: file ini cuplikan satu halaman untuk pratinjau */
  | { apa: 'capPdf'; files: { name: string; isi: Blob }[]; logo: File | null; opsi: OpsiCap; letak?: { i: number; jumlah: number } }
  | { apa: 'kunciPdf'; files: { name: string; isi: Blob }[]; sandi: string }
  /** `isi`: salinan yang sudah terbuka dari periksaPdf */
  | { apa: 'lepasSandi'; files: { name: string; isi: Blob }[]; halaman: number }
  | { apa: 'kecilPdf'; files: { name: string; isi: Blob }[]; mutu: MutuPdf }
  | { apa: 'bacaTabel'; file: File } | { apa: 'bacaTempel'; teks: string }
  | { apa: 'massal'; S: DocState; orang: Orang[]; cara: CaraMassal }
  | { apa: 'bukaZip'; file: File }
  | { apa: 'ambilZip'; file: File; entri: Entri }
  | { apa: 'buatZip'; files: FileZip[] }
  /** gambar kecil untuk layar editor */
  | { apa: 'lihat'; file: File; sisi: number }
  | { apa: 'ukur'; files: File[]; opsi: OpsiUkur }
  | { apa: 'pasfoto'; files: File[]; opsi: OpsiPasFoto }
  | { apa: 'zip'; files: { nama: string; blob: Blob }[] };
export interface Jawaban {
  periksa: Info;
  ubah: { hasil: HasilUbah[]; gagal: Gagal[] };
  pdf: { blob: Blob | null; halaman: number; gagal: Gagal[] };
  periksaGabung: Info | InfoPdf;
  kompres: { hasil: HasilKompres[]; gagal: Gagal[] };
  gabung: Jawaban['pdf'];
  periksaPdf: InfoPdf;
  aturPdf: FilePdf[];
  capPdf: FilePdf;
  kunciPdf: { blob: Blob; halaman: number };
  lepasSandi: { blob: Blob; halaman: number };
  kecilPdf: HasilKecil;
  bacaTabel: InfoTabel;
  bacaTempel: InfoTabel;
  massal: HasilMassal;
  bukaZip: Entri[];
  ambilZip: Blob;
  buatZip: { blob: Blob; jumlah: number; asal: number };
  lihat: { blob: Blob; w: number; h: number };
  ukur: { hasil: HasilUbah[]; gagal: Gagal[] };
  pasfoto: HasilPasFoto;
  zip: Blob;
}

const bacaByte = async (f: Blob): Promise<Byte> => new Uint8Array(await f.arrayBuffer().catch(() => { throw new GalatFile('File tidak bisa dibaca. Mungkin sudah dipindah atau dihapus; pilih ulang.'); }));
/** `tujuan` diisi saat memeriksa: HEIC dan DNG untuk tool lain langsung ditolak dengan ajakan pindah, tanpa dibuka. */
const baca = async (f: Blob, { tujuan, kamera }: { tujuan?: Tujuan; kamera?: boolean } = {}): Promise<Gambar> => {
  const b = await bacaByte(f), j = kenali(b);
  if (j !== 'heic' && j !== 'dng') return bacaGambar(b);
  if (tujuan && tujuan !== j) throw tolak(j);
  return j === 'heic' ? gambarHeic(b) : gambarDng(b, kamera);
};

const buat = async (g: Gambar, o: OpsiUbah, p3: boolean) => {
  const k = await lukis(g, p3, o.ke === 'jpg' ? o.latar : undefined);
  const blob = await kodekan(k, TIPE[o.ke], o.ke === 'jpg' ? o.kualitas : undefined);
  lepas(k);
  return { blob: blob!, profil: await periksaHasil(blob, o.ke, g.w, g.h) };
};
/** Gambar berwarna lebar ditulis dalam Display P3 beserta profilnya; bila browser tidak bisa, warnanya disesuaikan ke sRGB. */
const ubahSatu = async (g: Gambar, o: OpsiUbah): Promise<{ blob: Blob; catatan: string }> => {
  if (o.kamera && o.ke === 'jpg' && o.kualitas === 1 && g.jpg && g.orient === 1) { // JPG kamera apa adanya, hanya tanpa metadata
    (await lukis(g, false)).width = 0;
    return { blob: new Blob(g.bersih(), { type: TIPE.jpg }), catatan: '' };
  }
  if (g.lebar) {
    const r = await buat(g, o, true);
    if (r.profil) return { blob: r.blob, catatan: '' };
  }
  return { blob: (await buat(g, o, false)).blob, catatan: g.lebar ? 'Warna disesuaikan ke sRGB karena browser ini tidak bisa menyimpan profil warna aslinya.' : '' };
};

const SATU_BINGKAI = 'Gambar bergerak: hanya gambar pertama yang dipakai.';
/** PNG yang warnanya hanya bisa diterjemahkan browser, dan WebP, menjadi PNG dulu untuk PDF. */
const lewatKanvas = (g: Gambar) => g.jenis === 'webp' || !!g.png?.gamaLain;

/** Ada bagian yang tembus pandang. */
export const tembus = (g: Gambar): boolean => (g.png ? adaTransparan(g.png) : !!g.alfa);

const periksa = (g: Gambar, tujuan: Tujuan, nama = ''): Info => {
  if ((g.jenis === 'jpg' || g.jenis === 'png' || g.jenis === 'webp') && (tujuan === 'heic' || tujuan === 'dng')) {
    const isi = { jpg: 'JPG', png: 'PNG', webp: 'WebP' }[g.jenis];
    // aplikasi pengirim kadang mengubah fotonya tanpa mengganti akhiran namanya
    throw new GalatFile(nama.toLowerCase().endsWith('.' + tujuan) ? `Nama file ini berakhiran ${tujuan.toUpperCase()}, tetapi isinya sudah berformat ${isi}. Ganti akhiran namanya menjadi .${g.jenis}, dan fotonya bisa langsung dipakai.` : `File ini sudah berformat ${isi}, jadi tidak perlu diubah. Pilih foto ${tujuan.toUpperCase()}.`);
  }
  if ((tujuan === 'kompres' || tujuan === 'ukur') && g.animasi) throw new GalatFile(`Gambar bergerak belum bisa ${tujuan === 'ukur' ? 'diubah ukurannya' : 'dikompres'}, karena geraknya akan hilang.`);
  if (g.jenis === 'webp' && (tujuan === 'jpg' || tujuan === 'png')) throw new GalatFile('Gambar WebP belum bisa dipakai di sini. Pilih file PNG atau JPG.');
  if (tujuan === 'jpg' && Math.max(g.w, g.h) > MAKS_SISI_JPG) throw new GalatFile('Sisi gambar melebihi 65.535 px, batas format JPG. Biarkan sebagai PNG atau potong dulu gambarnya.');
  const enamBelas = g.png?.bit === 16 && tujuan !== 'kompres' && (tujuan !== 'pdf' || lewatKanvas(g));
  return {
    jenis: g.jenis, w: g.w, h: g.h, kamera: g.kamera,
    transparan: (tujuan === 'jpg' || tujuan === 'kompres') && tembus(g),
    catatan: [...(g.catatan ?? []), g.animasi && SATU_BINGKAI, enamBelas && 'Warna 16 bit menjadi 8 bit.', g.jpg?.komp === 4 && tujuan !== 'pdf' && tujuan !== 'jpg' && 'Warna cetak CMYK diubah ke RGB, jadi bisa sedikit berbeda.'].filter((s) => !!s) as string[],
  };
};

export type Maju = (selesai: number, total: number, nama: string) => void;
/** Jalankan f untuk tiap file; file yang bermasalah dicatat dan yang lain dilanjutkan. */
const tiap = async <T extends { name: string }>(files: T[], maju: Maju, f: (file: T) => Promise<void>): Promise<Gagal[]> => {
  const gagal: Gagal[] = [];
  for (const [i, file] of files.entries()) {
    maju(i, files.length, file.name);
    try {
      await f(file);
    } catch (e) {
      if (!(e instanceof GalatFile)) throw e;
      gagal.push({ nama: file.name, pesan: e.message });
    }
  }
  maju(files.length, files.length, '');
  return gagal;
};

/** Gambar yang siap ditulis ke PDF. */
const untukPdf = async (g: Gambar): Promise<Gambar> => {
  if (lewatKanvas(g) || g.jenis === 'dng') {
    const { blob } = await ubahSatu(g, { ke: g.jenis === 'dng' ? 'jpg' : 'png', kualitas: 1, latar: '' });
    return bacaGambar(new Uint8Array(await blob.arrayBuffer()));
  }
  // JPG tidak digambar ulang, tetapi dicoba dibuka supaya file rusak tidak menjadi halaman kosong
  if (g.jpg) (await createImageBitmap(new Blob(g.bersih(), { type: TIPE.jpg })).catch(() => { throw new GalatFile('Gambar ini tidak bisa dibuka. Filenya rusak, atau terlalu besar untuk perangkat ini.'); })).close();
  return g;
};

/** Logo watermark: tegak, sRGB, dan paling besar 1.600 px; lebih dari itu tidak terlihat di halaman. */
const logoPng = async (g: Gambar) => {
  const s = Math.min(1, 1600 / Math.max(g.w, g.h)), w = Math.max(1, Math.round(g.w * s)), h = Math.max(1, Math.round(g.h * s)), k = await lukis(g, false), o = s < 1 ? perkecil(k, w, h, false) : k;
  const b = await kodekan(o, TIPE.png);
  lepas(k);
  lepas(o);
  await periksaHasil(b, 'png', w, h);
  return { png: await bacaByte(b!), w, h };
};

/** Gabung PDF. Mesinnya dimuat hanya saat dibutuhkan, supaya tool gambar tidak ikut membawanya. */
const periksaGabung = async (file: File, sandi?: string): Promise<Info | InfoPdf> => {
  const [{ jenisGabung }, { periksaPdf }] = await Promise.all([import('../gabung/jenis'), import('../gabung/pdf')]);
  const b = await bacaByte(file);
  if (jenisGabung(b) === 'pdf') return periksaPdf(b, sandi);
  const besar = masalahFile(file.size);
  if (besar) throw new GalatFile(besar.replace('file melebihi', 'gambar melebihi'));
  return periksa(bacaGambar(b), 'pdf');
};
const gabung = async (files: Extract<Perintah, { apa: 'gabung' }>['files'], maju: Maju): Promise<Jawaban['gabung']> => {
  const [{ jenisGabung }, { bukaPdf, gabungan }] = await Promise.all([import('../gabung/jenis'), import('../gabung/pdf')]);
  const s = await gabungan(), L = files.map((f, i) => ({ ...f, name: f.nama, i }));
  const gagal = await tiap(L, maju, async (f) => {
    const b = await bacaByte(f.isi);
    if (jenisGabung(b) === 'pdf') await s.pdf(await bukaPdf(b), f.halaman, () => maju(f.i, L.length, f.nama));
    else s.gambar(await untukPdf(bacaGambar(b)));
  });
  const halaman = s.halaman();
  return { blob: halaman ? new Blob([await s.selesai()], { type: 'application/pdf' }) : null, halaman, gagal };
};

export const kerjakan = async (p: Perintah, maju: Maju): Promise<Jawaban[Perintah['apa']]> => {
  if (p.apa === 'periksa') return periksa(await baca(p.file, p), p.tujuan, p.file.name);
  if (p.apa === 'periksaGabung') return periksaGabung(p.file, p.sandi);
  if (p.apa === 'periksaPdf') {
    const [{ jenisPdf }, { periksaPdf }] = await Promise.all([import('../atur/pdf'), import('../gabung/pdf')]), b = await bacaByte(p.file);
    jenisPdf(b);
    return periksaPdf(b, p.sandi, p.utuh);
  }
  if (p.apa === 'capPdf') {
    const { capPdf } = await import('../nomor/cap'), f = p.files[0];
    maju(0, 1, f.name);
    return capPdf(await bacaByte(f.isi), f.name, p.opsi, p.logo && (await logoPng(await baca(p.logo))), p.letak, () => maju(0, 1, f.name));
  }
  if (p.apa === 'kunciPdf') {
    maju(0, 1, p.files[0].name);
    return (await import('../gabung/kunci')).kunciPdf(await bacaByte(p.files[0].isi), p.sandi, () => maju(0, 1, p.files[0].name));
  }
  if (p.apa === 'lepasSandi') {
    maju(0, 1, p.files[0].name);
    return (await import('../gabung/kunci')).lepasSandi(await bacaByte(p.files[0].isi), p.halaman, () => maju(0, 1, p.files[0].name));
  }
  if (p.apa === 'kecilPdf') {
    maju(0, 1, p.files[0].name);
    return (await import('../kecil/pdf')).kecilkanPdf(await bacaByte(p.files[0].isi), p.mutu, (i, total) => maju(i, total, p.files[0].name));
  }
  if (p.apa === 'bacaTabel') return (await import('../massal/baca')).bacaTabel(p.file);
  if (p.apa === 'bacaTempel') return (await import('../massal/baca')).bacaTempel(p.teks);
  if (p.apa === 'massal') return (await import('../massal/buat')).buatMassal(p.S, p.orang, p.cara, (i, nama) => maju(i, p.orang.length, nama));
  if (p.apa === 'bukaZip') return (await import('../zip/zip')).bukaZip(p.file);
  if (p.apa === 'ambilZip') return (await import('../zip/zip')).ambilZip(p.file, p.entri);
  if (p.apa === 'buatZip') return (await import('../zip/zip')).buatZip(p.files, (i, nama) => maju(i, p.files.length, nama));
  if (p.apa === 'aturPdf') return (await import('../atur/pdf')).aturPdf(await bacaByte(p.files[0].isi), p.files[0].name, p.bagian, (i, nama) => maju(i, p.bagian.length, nama));
  if (p.apa === 'gabung') return gabung(p.files, maju);
  if (p.apa === 'kompres') {
    const { kompresSatu } = await import('./kompres-proses'), hasil: HasilKompres[] = [], nama = new Set<string>();
    const gagal = await tiap(p.files, maju, async (f) => {
      const g = await baca(f.file), r = await kompresSatu(g, p.opsi, f.skala);
      hasil.push({ ...r, nama: namaHasil(f.name.replace(/(\.[^.]*)?$/, '-kecil$1'), r.jenis, nama), asal: f.name, sebelum: f.file.size, no: p.files.indexOf(f) });
    });
    return { hasil, gagal };
  }
  if (p.apa === 'ubah') {
    const hasil: HasilUbah[] = [], nama = new Set<string>();
    const gagal = await tiap(p.files, maju, async (f) => {
      const g = await baca(f, p.opsi), r = await ubahSatu(g, p.opsi);
      hasil.push({ nama: namaHasil(f.name, p.opsi.ke, nama), blob: r.blob, w: g.w, h: g.h, asal: f.name, sebelum: f.size, catatan: [r.catatan, p.opsi.kamera && g.catatan?.[0]].filter(Boolean).join(' ') });
    });
    return { hasil, gagal };
  }
  if (p.apa === 'lihat') return (await import('./ukur-proses')).lihatSatu(await baca(p.file), p.sisi);
  if (p.apa === 'ukur') {
    const { ukurSatu } = await import('./ukur-proses'), hasil: HasilUbah[] = [], nama = new Set<string>();
    const gagal = await tiap(p.files, maju, async (f) => {
      const { jenis, ...r } = await ukurSatu(await baca(f), p.opsi);
      hasil.push({ ...r, nama: namaHasil(f.name.replace(/(\.[^.]*)?$/, `-${r.w}x${r.h}$1`), jenis, nama), asal: f.name, sebelum: f.size });
    });
    return { hasil, gagal };
  }
  if (p.apa === 'pasfoto') {
    maju(0, 1, p.files[0].name);
    return (await import('./ukur-proses')).buatPasFoto(await baca(p.files[0]), p.opsi);
  }
  if (p.apa === 'pdf') {
    const s = await susunPdf(p.opsi);
    const gagal = await tiap(p.files, maju, async (f) => { s.tambah(await untukPdf(await baca(f, p))); });
    const halaman = s.halaman();
    if (!halaman) return { blob: null, halaman, gagal };
    const b = await s.selesai();
    if (halaman !== p.files.length - gagal.length || latin(b, 0, 5) !== '%PDF-') throw new Error('PDF tidak lengkap');
    return { blob: new Blob([b], { type: 'application/pdf' }), halaman, gagal };
  }
  /* ZIP tanpa kompresi ulang (gambar sudah padat), dibaca sepotong-sepotong agar hemat memori */
  const { Zip, ZipPassThrough } = await import('fflate'), L: Blob[] = [];
  let salah: Error | null = null;
  const z = new Zip((e, d) => { if (e) salah = e; else L.push(new Blob([d as Byte])); });
  for (const f of p.files) {
    const isi = new ZipPassThrough(f.nama), n = 4 * 1024 ** 2;
    z.add(isi);
    for (let i = 0; i < f.blob.size; i += n) isi.push(new Uint8Array(await f.blob.slice(i, i + n).arrayBuffer()), i + n >= f.blob.size);
  }
  z.end();
  if (salah) throw salah;
  return new Blob(L, { type: 'application/zip' });
};
