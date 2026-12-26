/* Aturan Kompres Gambar yang tidak menyentuh canvas: pencarian kualitas, dan file yang dipertahankan. */
import { tiffOrientasi } from './exif';
import { latin, type Byte } from './jenis';
import type { Gambar } from './periksa';
import { chunkPng } from './png';
import type { Mutu } from './target';

export const KUALITAS: Record<Mutu, number> = { tinggi: 0.9, seimbang: 0.75, kecil: 0.55 };
/** Jumlah warna PNG; tanpa angka berarti pikselnya tidak berubah. */
export const WARNA_PNG: Record<Mutu, number | undefined> = { tinggi: undefined, seimbang: 256, kecil: 64 };
/** Di bawah ini kotak-kotak dan noda sudah jelas terlihat, jadi tidak pernah dipakai. */
export const TERENDAH = 0.5;
const TERTINGGI = 0.95;

/** Kualitas tertinggi yang hasilnya tidak melebihi target. `cukup` false: kualitas terendah yang layak pun masih terlalu besar. */
export const cariKualitas = async (buat: (q: number) => Promise<Blob>, target: number): Promise<{ blob: Blob; cukup: boolean }> => {
  let atas = TERTINGGI, bawah = TERENDAH, blob = await buat(atas);
  if (blob.size <= target) return { blob, cukup: true };
  blob = await buat(bawah);
  if (blob.size > target) return { blob, cukup: false };
  for (let i = 0; i < 7 && blob.size < target * 0.985; i++) {
    const q = (atas + bawah) / 2, b = await buat(q);
    if (b.size <= target) { bawah = q; if (b.size > blob.size) blob = b; } else atas = q;
  }
  return { blob, cukup: true };
};

/** Isi file tanpa metadata, tetapi arah fotonya tetap tertulis bila memang diputar. */
export const denganOrientasi = (g: Gambar): Byte[] => {
  const L = g.bersih();
  if (g.orient === 1) return L;
  const t = tiffOrientasi(g.orient);
  if (g.jenis === 'jpg') return [L[0], Uint8Array.of(0xff, 0xe1, 0, t.length + 8, 0x45, 0x78, 0x69, 0x66, 0, 0, ...t), ...L.slice(1)];
  if (g.jenis === 'png') return [...L.slice(0, 2), chunkPng('eXIf', t), ...L.slice(2)];
  // WebP: EXIF di akhir, dengan penandanya di VP8X (selalu ada bila file aslinya punya EXIF)
  const kepala = L[0].slice(), v = new DataView(kepala.buffer), exif = new Uint8Array(8 + t.length);
  exif.set([0x45, 0x58, 0x49, 0x46, t.length]);
  exif.set(t, 8);
  v.setUint32(4, v.getUint32(4, true) + exif.length, true);
  return [kepala, ...L.slice(1).map((s) => { if (latin(s, 0, 4) !== 'VP8X') return s; const x = s.slice(); x[8] |= 8; return x; }), exif];
};

/** Skala terbesar yang terbukti mencapai target, mulai dari taksiran luas gambar. null bila gambarnya jadi terlalu kecil. */
export const cariSkala = async (target: number, ukuran: number, sisi: number, coba: (skala: number) => Promise<number>): Promise<number | null> => {
  let s = Math.min(0.95, Math.sqrt(target / ukuran) * 0.88); // 0,88: menyisakan ruang untuk kualitas di atas yang terendah
  for (let i = 0; i < 8 && sisi * s >= 48; i++, s *= 0.85) if (await coba(s) <= target) return s;
  return null;
};
