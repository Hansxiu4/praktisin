/* Putar, luruskan, potong, dan ubah ukuran: hitungannya saja, dipakai editor di halaman dan prosesnya di Worker.
   Urutannya: gambar diputar, diluruskan, lalu dipotong. Potongan disimpan sebagai pecahan (0 sampai 1) dari bingkai,
   yaitu bagian terbesar yang sebanding dengan gambarnya dan tidak memuat sudut kosong. */

export interface Kotak { x: number; y: number; w: number; h: number }
export interface Bentuk {
  /** searah jarum jam */
  putar: 0 | 90 | 180 | 270;
  /** derajat, -15 sampai 15 */
  lurus: number;
  potong: Kotak;
  /** lebar dibagi tinggi dalam piksel; null berarti bebas */
  rasio: number | null;
}
export type Sudut = 'ka' | 'na' | 'kb' | 'nb'; // kiri/kanan (k, n), atas/bawah (a, b)
export type Ukuran = { cara: 'piksel'; w: number | null; h: number | null; kunci: boolean } | { cara: 'persen'; p: number };

export const PENUH: Kotak = { x: 0, y: 0, w: 1, h: 1 };
export const UTUH: Bentuk = { putar: 0, lurus: 0, potong: PENUH, rasio: null };
export const LURUS_MAKS = 15;
/** Sisi potongan terkecil, sebagai pecahan bingkai. */
const TERKECIL = 0.05;

const penuh = (p: Kotak) => p.x === 0 && p.y === 0 && p.w === 1 && p.h === 1;
export const adaUbahan = (b: Bentuk): boolean => b.putar !== 0 || b.lurus !== 0 || !penuh(b.potong);
const jepit = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);

/** Ukuran bingkai dalam piksel gambar asal: resolusinya tidak pernah ditambah atau dikurangi. */
export const bingkai = (w: number, h: number, b: Pick<Bentuk, 'putar' | 'lurus'>): { w: number; h: number } => {
  const [W, H] = b.putar % 180 ? [h, w] : [w, h];
  if (!b.lurus) return { w: W, h: H };
  const r = Math.abs(b.lurus) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), k = Math.min(W / (W * c + H * s), H / (W * s + H * c));
  // satu piksel di tiap sisi dibuang, karena tepi gambar yang miring dihaluskan menjadi setengah tembus
  return { w: Math.max(1, Math.floor(W * k) - 2), h: Math.max(1, Math.floor(H * k) - 2) };
};

/** Potongan dalam piksel utuh, dihitung dari sudut kiri atas bingkai. */
export const wilayah = (w: number, h: number, b: Bentuk): Kotak => {
  const F = bingkai(w, h, b), p = b.potong;
  let pw = jepit(Math.round(p.w * F.w), 1, F.w), ph = jepit(Math.round(p.h * F.h), 1, F.h);
  if (b.rasio) {
    ph = Math.max(1, Math.round(pw / b.rasio));
    if (ph > F.h) { ph = F.h; pw = jepit(Math.round(ph * b.rasio), 1, F.w); }
  }
  return { x: jepit(Math.round(p.x * F.w), 0, F.w - pw), y: jepit(Math.round(p.y * F.h), 0, F.h - ph), w: pw, h: ph };
};

/** Matriks setTransform untuk menggambar gambar asal ke kanvas seukuran potongan. */
export const matriksPotong = (w: number, h: number, b: Bentuk): [number, number, number, number, number, number] => {
  const F = bingkai(w, h, b), k = wilayah(w, h, b), r = (b.putar + b.lurus) * Math.PI / 180;
  // kelipatan 90 derajat harus tepat, supaya pikselnya tidak dihaluskan
  const [c, s] = b.lurus ? [Math.cos(r), Math.sin(r)] : ({ 0: [1, 0], 90: [0, 1], 180: [-1, 0], 270: [0, -1] } as const)[b.putar];
  const nol = (v: number) => v + 0 || 0; // -0 menjadi 0
  return [c, s, nol(-s), c, nol(F.w / 2 - k.x - (c * w - s * h) / 2), nol(F.h / 2 - k.y - (s * w + c * h) / 2)];
};

/** Potongan terbesar di tengah bingkai w x h dengan rasio r. */
export const potongRasio = (w: number, h: number, r: number | null): Kotak => {
  if (!r) return PENUH;
  const pw = Math.min(1, r * h / w), ph = Math.min(1, w / r / h);
  return { x: (1 - pw) / 2, y: (1 - ph) / 2, w: pw, h: ph };
};

export const geser = (p: Kotak, dx: number, dy: number): Kotak => ({ ...p, x: jepit(p.x + dx, 0, 1 - p.w), y: jepit(p.y + dy, 0, 1 - p.h) });

/** Tarik satu sudut; sudut seberangnya diam. `rf`: lebar dibagi tinggi dalam pecahan bingkai, null berarti bebas. */
export const tarik = (p: Kotak, s: Sudut, dx: number, dy: number, rf: number | null): Kotak => {
  const kiri = s[0] === 'k', atas = s[1] === 'a', sx = kiri ? p.x + p.w : p.x, sy = atas ? p.y + p.h : p.y; // titik yang diam
  const mw = kiri ? sx : 1 - sx, mh = atas ? sy : 1 - sy;
  let w = jepit(p.w + (kiri ? -dx : dx), Math.min(TERKECIL, mw), mw), h = jepit(p.h + (atas ? -dy : dy), Math.min(TERKECIL, mh), mh);
  if (rf) {
    w = Math.min(Math.max(w, h * rf), mw, mh * rf); // mengikuti arah tarikan yang lebih jauh
    h = w / rf;
  }
  return { x: kiri ? sx - w : sx, y: atas ? sy - h : sy, w, h };
};

/** Bagian berasio r di dalam potongan k. Bila tingginya harus dikurangi, bagian bawah yang lebih banyak hilang: kepala ada di atas. */
export const dalamRasio = (k: Kotak, fw: number, fh: number, r: number): Kotak => {
  const kini = k.w * fw / (k.h * fh);
  if (Math.abs(kini - r) < 1e-9) return k;
  if (kini > r) { const w = k.h * fh * r / fw; return { ...k, x: k.x + (k.w - w) / 2, w }; }
  const h = k.w * fw / r / fh;
  return { ...k, y: k.y + (k.h - h) * 0.2, h };
};

/** Ukuran akhir dari potongan w x h. Isian yang kosong mengikuti ukuran potongannya. */
export const ukuranHasil = (w: number, h: number, u: Ukuran): [number, number] => {
  const bulat = (v: number) => Math.max(1, Math.round(v));
  if (u.cara === 'persen') return [bulat(w * u.p / 100), bulat(h * u.p / 100)];
  if (!u.kunci) return [u.w ?? w, u.h ?? h];
  return u.w ? [u.w, bulat(u.w * h / w)] : u.h ? [bulat(u.h * w / h), u.h] : [w, h];
};

/** Isian sentimeter, 1 sampai 20. null bila tidak jelas. */
export const bacaCm = (s: string): number | null => {
  const m = /^\s*(\d{1,2}(?:[.,]\d{1,2})?)\s*(?:cm)?\s*$/i.exec(s), n = m ? +m[1].replace(',', '.') : 0;
  return n >= 1 && n <= 20 ? n : null;
};
/** Isian bilangan bulat dalam batas; titik ribuan boleh. */
export const bacaBulat = (s: string, maks: number): number | null => {
  const m = /^\s*(\d+|\d{1,3}(?:\.\d{3})+)\s*$/.exec(s), n = m ? +m[1].replaceAll('.', '') : 0;
  return n >= 1 && n <= maks ? n : null;
};
