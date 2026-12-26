/* Pekerjaan berat tool gambar. Dijalankan di Web Worker (gambar.worker.ts), atau di halaman bila OffscreenCanvas tidak
   tersedia (klien.ts). Satu gambar pada satu waktu; canvas dan ImageBitmap dilepas segera. Resolusi tidak pernah
   diturunkan: bila perangkat tidak sanggup, file itu dinyatakan gagal. */
import type { InfoPdf } from '../gabung/pdf';
import { masalahFile } from './batas';
import { MATRIKS } from './exif';
import { GalatFile, kenali, latin, tolak, type Byte, type Pindah } from './jenis';
import { namaHasil } from './nama';
import { susunPdf, type OpsiPdf } from './pdf';
import { bacaGambar, type Gambar } from './periksa';
import { adaTransparan } from './png';
import { gambarDng, gambarHeic } from './sumber';

/** Untuk apa file diperiksa: menjadi JPG, PNG, atau PDF, atau tool pengubah jenis tertentu. */
export type Tujuan = 'jpg' | 'png' | 'pdf' | Pindah;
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
  | { apa: 'zip'; files: { nama: string; blob: Blob }[] };
export interface Jawaban {
  periksa: Info;
  ubah: { hasil: HasilUbah[]; gagal: Gagal[] };
  pdf: { blob: Blob | null; halaman: number; gagal: Gagal[] };
  periksaGabung: Info | InfoPdf;
  gabung: Jawaban['pdf'];
  zip: Blob;
}

const TIPE = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', dng: 'image/x-adobe-dng' };
const MAKS_SISI_JPG = 65535;
const TIDAK_SANGGUP = 'Perangkat ini tidak sanggup membuka gambar pada resolusi penuh. Gambar tidak diperkecil diam-diam; coba di komputer.';
type Kanvas = OffscreenCanvas | HTMLCanvasElement;
type Konteks = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

const bacaByte = async (f: Blob): Promise<Byte> => new Uint8Array(await f.arrayBuffer().catch(() => { throw new GalatFile('File tidak bisa dibaca. Mungkin sudah dipindah atau dihapus; pilih ulang.'); }));
/** `tujuan` diisi saat memeriksa: HEIC dan DNG untuk tool lain langsung ditolak dengan ajakan pindah, tanpa dibuka. */
const baca = async (f: Blob, { tujuan, kamera }: { tujuan?: Tujuan; kamera?: boolean } = {}): Promise<Gambar> => {
  const b = await bacaByte(f), j = kenali(b);
  if (j !== 'heic' && j !== 'dng') return bacaGambar(b);
  if (tujuan && tujuan !== j) throw tolak(j);
  return j === 'heic' ? gambarHeic(b) : gambarDng(b, kamera);
};

/** Gambar pada ukuran penuh dengan orientasi diterapkan. `latar` mengisi bagian yang tembus. */
const lukis = async (g: Gambar, p3: boolean, latar?: string): Promise<Kanvas> => {
  const s = await (g.buka?.() ?? createImageBitmap(new Blob(g.bersih(), { type: TIPE[g.jenis] }))).catch((e: Error) => {
    throw e instanceof GalatFile ? e : new GalatFile('Gambar ini tidak bisa dibuka. Filenya rusak, atau terlalu besar untuk perangkat ini.');
  });
  const tegak = s instanceof ImageData;
  const k: Kanvas = typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(1, 1);
  try {
    if (s.width !== (tegak ? g.w : g.w0) || s.height !== (tegak ? g.h : g.h0)) throw new GalatFile(TIDAK_SANGGUP);
    k.width = g.w;
    k.height = g.h;
    // willReadFrequently: digambar di CPU, sehingga piksel tidak melewati pembulatan atau batas tekstur GPU
    const c = k.getContext('2d', { willReadFrequently: true, colorSpace: p3 ? 'display-p3' : 'srgb' }) as Konteks | null;
    const alfa = (x: number, y: number) => c!.getImageData(x, y, 1, 1).data[3];
    // canvas yang melewati batas perangkat tetap kosong tanpa galat: coba dulu titik terjauhnya
    c?.fillRect(g.w - 1, g.h - 1, 1, 1);
    if (!c || alfa(g.w - 1, g.h - 1) !== 255) throw new GalatFile(TIDAK_SANGGUP);
    c.clearRect(0, 0, g.w, g.h);
    if (tegak) c.putImageData(s, 0, 0);
    else {
      const [a, b, d, e, x, y] = MATRIKS[g.orient];
      c.imageSmoothingEnabled = false;
      c.setTransform(a, b, d, e, x * g.w, y * g.h);
      c.drawImage(s, 0, 0);
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
    if ((g.jenis === 'jpg' || g.alfa === false) && [[0, 0], [g.w - 1, 0], [0, g.h - 1], [g.w - 1, g.h - 1], [g.w >> 1, g.h >> 1]].some(([u, v]) => alfa(u, v) !== 255)) throw new GalatFile(TIDAK_SANGGUP);
    if (latar) {
      c.globalCompositeOperation = 'destination-over';
      c.fillStyle = latar;
      c.fillRect(0, 0, g.w, g.h);
    }
    return k;
  } catch (e) {
    lepas(k);
    throw e instanceof GalatFile ? e : new GalatFile(TIDAK_SANGGUP);
  } finally {
    if (!tegak) s.close();
  }
};
const lepas = (k: Kanvas) => { k.width = k.height = 0; };

const kodekan = (k: Kanvas, type: string, quality?: number): Promise<Blob | null> =>
  'convertToBlob' in k ? k.convertToBlob({ type, quality }).catch(() => null) : new Promise((ok) => k.toBlob(ok, type, quality));

/** Pastikan berkas hasil utuh dan ukurannya benar. Mengembalikan true bila memuat profil warna. */
const periksaHasil = async (b: Blob | null, ke: 'jpg' | 'png', w: number, h: number): Promise<boolean> => {
  const salah = new GalatFile('Hasilnya tidak lengkap, jadi tidak disimpan. Coba lagi dengan lebih sedikit file.');
  if (!b || b.type !== TIPE[ke] || b.size < 40) throw salah;
  const awal = new Uint8Array(await b.slice(0, 65536).arrayBuffer()), akhir = new Uint8Array(await b.slice(-8).arrayBuffer());
  const v = new DataView(awal.buffer);
  let ukuran = [0, 0];
  if (ke === 'png' && latin(akhir, 0, 4) === 'IEND') ukuran = [v.getUint32(16), v.getUint32(20)];
  if (ke === 'jpg' && akhir[6] === 0xff && akhir[7] === 0xd9)
    for (let p = 2; p + 9 < awal.length; p += 2 + v.getUint16(p + 2)) if (awal[p + 1] >= 0xc0 && awal[p + 1] <= 0xc2) { ukuran = [v.getUint16(p + 7), v.getUint16(p + 5)]; break; }
  if (ukuran[0] !== w || ukuran[1] !== h) throw salah;
  return /iCCP|cICP|ICC_PROFILE/.test(latin(awal, 0, 4096));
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

const periksa = (g: Gambar, tujuan: Tujuan): Info => {
  if ((g.jenis === 'jpg' || g.jenis === 'png' || g.jenis === 'webp') && (tujuan === 'heic' || tujuan === 'dng')) throw new GalatFile(`File ini sudah berformat ${{ jpg: 'JPG', png: 'PNG', webp: 'WebP' }[g.jenis]}, jadi tidak perlu diubah. Pilih foto ${tujuan.toUpperCase()}.`);
  if (g.jenis === 'webp' && tujuan !== 'pdf') throw new GalatFile('Gambar WebP belum bisa dipakai di sini. Pilih file PNG atau JPG.');
  if (tujuan === 'jpg' && Math.max(g.w, g.h) > MAKS_SISI_JPG) throw new GalatFile('Sisi gambar melebihi 65.535 px, batas format JPG. Biarkan sebagai PNG atau potong dulu gambarnya.');
  const enamBelas = g.png?.bit === 16 && (tujuan !== 'pdf' || lewatKanvas(g));
  return {
    jenis: g.jenis, w: g.w, h: g.h, kamera: g.kamera,
    transparan: tujuan === 'jpg' && !!g.png && adaTransparan(g.png),
    catatan: [...(g.catatan ?? []), g.animasi && SATU_BINGKAI, enamBelas && 'Warna 16 bit menjadi 8 bit.', g.jpg?.komp === 4 && tujuan === 'png' && 'Warna cetak CMYK diubah ke RGB, jadi bisa sedikit berbeda.'].filter((s) => !!s) as string[],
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
  if (p.apa === 'periksa') return periksa(await baca(p.file, p), p.tujuan);
  if (p.apa === 'periksaGabung') return periksaGabung(p.file, p.sandi);
  if (p.apa === 'gabung') return gabung(p.files, maju);
  if (p.apa === 'ubah') {
    const hasil: HasilUbah[] = [], nama = new Set<string>();
    const gagal = await tiap(p.files, maju, async (f) => {
      const g = await baca(f, p.opsi), r = await ubahSatu(g, p.opsi);
      hasil.push({ nama: namaHasil(f.name, p.opsi.ke, nama), blob: r.blob, w: g.w, h: g.h, asal: f.name, sebelum: f.size, catatan: [r.catatan, p.opsi.kamera && g.catatan?.[0]].filter(Boolean).join(' ') });
    });
    return { hasil, gagal };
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
