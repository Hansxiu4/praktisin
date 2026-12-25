/* Pembuat gambar contoh untuk uji. Semua gambar dihitung di sini: tidak ada foto atau data orang sungguhan. */
import { deflateSync } from 'node:zlib';

type Titik = (x: number, y: number) => number[];
const u16 = (n: number) => [n >> 8 & 255, n & 255];
const u32 = (n: number) => [n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255];
const huruf = (s: string) => [...Buffer.from(s, 'latin1')];

/** Empat bidang berwarna berbeda: arah gambar bisa dikenali dari sudutnya (kiri atas merah, kanan atas hijau, kiri bawah biru, kanan bawah kuning). */
export const sudut = (w: number, h: number): Titik => (x, y) => (y < h / 2 ? (x < w / 2 ? [220, 30, 30] : [30, 170, 60]) : x < w / 2 ? [30, 60, 200] : [235, 200, 40]);

/* ---------- metadata ---------- */

/** Blok TIFF berisi orientasi dan, bila diminta, lokasi GPS serta nama alat palsu. */
export const tiff = (orient: number, gps = false): number[] => {
  const alat = huruf('ALAT-RAHASIA\0'), n = gps ? 3 : 1, akhir = 8 + 2 + n * 12 + 4;
  const isi = [...huruf('MM'), ...u16(42), ...u32(8), ...u16(n)];
  if (gps) isi.push(...u16(0x010f), ...u16(2), ...u32(alat.length), ...u32(akhir));
  isi.push(...u16(0x0112), ...u16(3), ...u32(1), ...u16(orient), 0, 0);
  if (gps) isi.push(...u16(0x8825), ...u16(4), ...u32(1), ...u32(akhir + alat.length + 1));
  isi.push(...u32(0));
  if (gps) isi.push(...alat, 0, ...u16(1), ...u16(1), ...u16(2), ...u32(2), ...huruf('S\0'), 0, 0, ...u32(0), ...huruf('GPS-RAHASIA'));
  return isi;
};

/** Profil ICC matriks. p3: warna primer Display P3; tanpa p3: sRGB. */
export const icc = (p3 = true): number[] => {
  const s15 = (v: number) => u32(Math.round(v * 65536) >>> 0);
  const xyz = (v: number[]) => [...huruf('XYZ '), ...u32(0), ...v.flatMap(s15)];
  const teks = (s: string) => [...huruf('mluc'), ...u32(0), ...u32(1), ...u32(12), ...huruf('enUS'), ...u32(s.length * 2), ...u32(28), ...[...s].flatMap((c) => [0, c.charCodeAt(0)])];
  const kurva = [...huruf('para'), ...u32(0), ...u16(3), 0, 0, ...[2.4, 1 / 1.055, 0.055 / 1.055, 1 / 12.92, 0.04045].flatMap(s15)];
  const P = p3 ? [[0.51512, 0.2412, -0.00105], [0.29198, 0.69225, 0.04189], [0.1571, 0.06657, 0.78407]] : [[0.43607, 0.22249, 0.01392], [0.38515, 0.71687, 0.09708], [0.14307, 0.06061, 0.7141]];
  const T: [string, number[]][] = [['desc', teks(p3 ? 'Uji P3' : 'Uji sRGB')], ['cprt', teks('CC0')], ['wtpt', xyz([0.9642, 1, 0.8249])], ['rXYZ', xyz(P[0])], ['gXYZ', xyz(P[1])], ['bXYZ', xyz(P[2])], ['rTRC', kurva], ['gTRC', kurva], ['bTRC', kurva]];
  const daftar: number[] = [], isi: number[] = [];
  for (const [t, d] of T) {
    daftar.push(...huruf(t), ...u32(128 + 4 + T.length * 12 + isi.length), ...u32(d.length));
    isi.push(...d, ...Array((4 - d.length % 4) % 4).fill(0));
  }
  const kepala = [...u32(0), ...u32(0), ...u32(0x04300000), ...huruf('mntrRGB XYZ '), ...Array(12).fill(0), ...huruf('acsp'), ...Array(28).fill(0), ...s15(0.9642), ...s15(1), ...s15(0.8249), ...Array(48).fill(0)];
  const b = [...kepala, ...u32(T.length), ...daftar, ...isi];
  b.splice(0, 4, ...u32(b.length));
  return b;
};

/* ---------- JPG ---------- */

export interface OpsiJpg {
  w: number; h: number; warna: Titik;
  /** 1 hitam putih, 3 berwarna, 4 CMYK gaya Adobe (nilai terbalik) */
  komp?: 1 | 3 | 4;
  progresif?: boolean; orient?: number; gps?: boolean; icc?: number[]; komentar?: string;
  /** sampah sesudah akhir gambar, seperti gambar kedua yang ditempelkan sebagian HP */
  ekor?: number[];
}
const ZIG = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63];
const COS = Array.from({ length: 64 }, (_, i) => Math.cos(((2 * (i >> 3) + 1) * (i & 7) * Math.PI) / 16) * ((i & 7) ? 0.5 : Math.SQRT1_2 / 2));
export const segmen = (m: number, d: number[]) => [0xff, m, ...u16(d.length + 2), ...d];

/** JPG tanpa kompresi warna (4:4:4) dengan kuantisasi 1. Kode Huffman panjang tetap: DC 4 bit, AC 8 bit. */
export const jpg = (o: OpsiJpg): Buffer => {
  const { w, h, komp = 3 } = o, bw = Math.ceil(w / 8), bh = Math.ceil(h / 8);
  const AC: number[] = [0, 0xf0];
  for (let r = 0; r < 16; r++) for (let s = 1; s <= 10; s++) AC.push(r << 4 | s);
  const nilai = (x: number, y: number) => {
    const c = o.warna(Math.min(x, w - 1), Math.min(y, h - 1));
    if (komp !== 3) return komp === 1 ? [c[0]] : c.map((v) => 255 - v);
    const [r, g, b] = c;
    return [0.299 * r + 0.587 * g + 0.114 * b, 128 - 0.168736 * r - 0.331264 * g + 0.5 * b, 128 + 0.5 * r - 0.418688 * g - 0.081312 * b];
  };
  const blok: Int32Array[][] = Array.from({ length: komp }, () => []);
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    const px = Array.from({ length: 64 }, (_, i) => nilai(bx * 8 + (i & 7), by * 8 + (i >> 3)));
    for (let k = 0; k < komp; k++) {
      const t = new Float64Array(64), z = new Int32Array(64);
      for (let y = 0; y < 8; y++) for (let u = 0; u < 8; u++) for (let x = 0; x < 8; x++) t[y * 8 + u] += (px[y * 8 + x][k] - 128) * COS[x * 8 + u];
      for (let i = 0; i < 64; i++) { let s = 0; for (let y = 0; y < 8; y++) s += t[y * 8 + (ZIG[i] & 7)] * COS[y * 8 + (ZIG[i] >> 3)]; z[i] = Math.round(s); }
      blok[k].push(z);
    }
  }
  const scan = (K: number[], dari: number, ke: number) => {
    const out: number[] = [];
    let a = 0, n = 0;
    const bit = (v: number, p: number) => { for (let i = p - 1; i >= 0; i--) { a = a << 1 | (v >> i & 1); if (++n === 8) { out.push(a); if (a === 255) out.push(0); a = n = 0; } } };
    const besar = (v: number) => 32 - Math.clz32(Math.abs(v));
    const angka = (v: number, s: number) => bit(v < 0 ? v + (1 << s) - 1 : v, s);
    const lalu = Array(komp).fill(0);
    for (let i = 0; i < bw * bh; i++) for (const k of K) {
      const z = blok[k][i];
      if (!dari) { const d = z[0] - lalu[k], s = besar(d); lalu[k] = z[0]; bit(s, 4); angka(d, s); }
      let nol = 0;
      for (let j = Math.max(1, dari); j <= ke; j++) {
        if (!z[j]) { nol++; continue; }
        for (; nol > 15; nol -= 16) bit(1, 8);
        const s = besar(z[j]);
        bit(AC.indexOf(nol << 4 | s), 8);
        angka(z[j], s);
        nol = 0;
      }
      if (nol) bit(0, 8);
    }
    while (n) bit(1, 1);
    return [...segmen(0xda, [K.length, ...K.flatMap((k) => [k + 1, 0]), dari, ke, 0]), ...out];
  };
  const semua = Array.from({ length: komp }, (_, k) => k);
  const b = [0xff, 0xd8];
  if (komp !== 4) b.push(...segmen(0xe0, [...huruf('JFIF\0'), 1, 1, 0, 0, 1, 0, 1, 0, 0]));
  if (o.orient || o.gps) b.push(...segmen(0xe1, [...huruf('Exif\0\0'), ...tiff(o.orient ?? 1, o.gps)]));
  if (o.gps) b.push(...segmen(0xe1, huruf('http://ns.adobe.com/xap/1.0/\0<x>XMP-RAHASIA</x>')), ...segmen(0xed, huruf('Photoshop 3.0\0IPTC-RAHASIA')));
  if (o.icc) b.push(...segmen(0xe2, [...huruf('ICC_PROFILE\0'), 1, 1, ...o.icc]));
  if (komp === 4) b.push(...segmen(0xee, [...huruf('Adobe'), 0, 100, 0, 0, 0, 0, 0]));
  if (o.komentar) b.push(...segmen(0xfe, huruf(o.komentar)));
  b.push(...segmen(0xdb, [0, ...Array(64).fill(1)]), ...segmen(o.progresif ? 0xc2 : 0xc0, [8, ...u16(h), ...u16(w), komp, ...semua.flatMap((k) => [k + 1, 0x11, 0])]));
  b.push(...segmen(0xc4, [0, 0, 0, 0, 12, ...Array(12).fill(0), ...Array.from({ length: 12 }, (_, i) => i)]));
  b.push(...segmen(0xc4, [0x10, ...Array(7).fill(0), AC.length, ...Array(8).fill(0), ...AC]));
  const S = o.progresif ? [scan(semua, 0, 0), ...semua.map((k) => scan([k], 1, 63))] : [scan(semua, 0, 63)];
  return Buffer.concat([Buffer.from(b), ...S.map((s) => Buffer.from(s)), Buffer.from([0xff, 0xd9]), Buffer.from(o.ekor ?? [])]);
};

/* ---------- PNG ---------- */

const TABEL = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = TABEL[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export const chunk = (t: string, d: Iterable<number>) => {
  const isi = Buffer.concat([Buffer.from(t, 'latin1'), Buffer.from(d as number[])]);
  return Buffer.concat([Buffer.from(u32(isi.length - 4)), isi, Buffer.from(u32(crc(isi)))]);
};
export interface OpsiPng {
  w: number; h: number;
  /** jenis warna PNG: 0 abu, 2 RGB, 3 palet, 4 abu+alfa, 6 RGBA */
  tipe?: 0 | 2 | 3 | 4 | 6; bit?: 1 | 2 | 4 | 8 | 16;
  /** nilai tiap kanal per titik, sesuai bit */
  titik: Titik;
  interlace?: boolean;
  /** chunk tambahan sebelum IDAT dan sesudahnya */
  awal?: Buffer[]; akhir?: Buffer[];
}
export const SALURAN = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as const;
const ADAM7 = [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]];

export const png = (o: OpsiPng): Buffer => {
  const { w, h, tipe = 2, bit = 8 } = o, bpp = Math.max(1, SALURAN[tipe] * bit >> 3), baris: Buffer[] = [];
  for (const [x0, y0, dx, dy] of o.interlace ? ADAM7 : [[0, 0, 1, 1]]) {
    const pw = Math.ceil((w - x0) / dx), ph = Math.ceil((h - y0) / dy);
    if (pw <= 0 || ph <= 0) continue;
    const n = Math.ceil(pw * SALURAN[tipe] * bit / 8);
    let lalu = Buffer.alloc(n);
    for (let y = 0; y < ph; y++) {
      const b = Buffer.alloc(n);
      let p = 0;
      for (let x = 0; x < pw; x++) for (const v of o.titik(x0 + x * dx, y0 + y * dy)) {
        if (bit === 16) { b[p >> 3] = v >> 8; b[(p >> 3) + 1] = v & 255; } else b[p >> 3] |= v << 8 - bit - (p & 7);
        p += bit;
      }
      const f = y % 5, r = Buffer.alloc(n + 1); // kelima jenis filter dipakai bergantian
      r[0] = f;
      for (let i = 0; i < n; i++) {
        const a = i >= bpp ? b[i - bpp] : 0, u = lalu[i], c = i >= bpp ? lalu[i - bpp] : 0, q = a + u - c;
        const pa = Math.abs(q - a), pb = Math.abs(q - u), pc = Math.abs(q - c);
        r[i + 1] = b[i] - [0, a, u, a + u >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][f];
      }
      baris.push(r);
      lalu = b;
    }
  }
  const data = deflateSync(Buffer.concat(baris)), tengah = data.length >> 1;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', [...u32(w), ...u32(h), bit, tipe, 0, 0, o.interlace ? 1 : 0]),
    ...(o.awal ?? []), chunk('IDAT', data.subarray(0, tengah)), chunk('IDAT', data.subarray(tengah)), ...(o.akhir ?? []), chunk('IEND', []),
  ]);
};
export const iccp = (p: number[]) => chunk('iCCP', [...huruf('uji\0'), 0, ...deflateSync(Buffer.from(p))]);
/** PNG dua bingkai: gambar utama dari `titik`, bingkai kedua hitam. */
export const apng = (w: number, h: number, titik: Titik) => {
  const fc = (n: number) => chunk('fcTL', [...u32(n), ...u32(w), ...u32(h), ...u32(0), ...u32(0), 0, 1, 0, 10, 0, 0]);
  return png({ w, h, titik, awal: [chunk('acTL', [...u32(2), ...u32(0)]), fc(0)], akhir: [fc(1), chunk('fdAT', [...u32(2), ...deflateSync(Buffer.alloc((w * 3 + 1) * h))])] });
};

/** Bungkus data VP8/VP8L dari WebP sederhana menjadi VP8X dengan EXIF. */
export const webpExif = (webp: Buffer, w: number, h: number, orient: number) => {
  const le = (n: number, p: number) => Array.from({ length: p }, (_, i) => n >> i * 8 & 255);
  const c = (t: string, d: number[]) => [...huruf(t), ...le(d.length, 4), ...d, ...(d.length & 1 ? [0] : [])];
  const isi = [...huruf('WEBP'), ...c('VP8X', [0x08, 0, 0, 0, ...le(w - 1, 3), ...le(h - 1, 3)]), ...webp.subarray(webp.toString('latin1', 12, 16) === 'VP8X' ? 30 : 12), ...c('EXIF', tiff(orient))];
  return Buffer.from([...huruf('RIFF'), ...le(isi.length, 4), ...isi]);
};
