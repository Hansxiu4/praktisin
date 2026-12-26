/* Membaca struktur dan baris piksel PNG tanpa canvas, sehingga 16 bit, palet, dan nilai di balik alfa tidak berubah.
   Baris dibaca bertahap: hanya PNG interlace yang butuh seluruh gambar di memori. */
import { Unzlib, Zlib } from 'fflate';
import { orientasi } from './exif';
import { GalatFile, latin, RUSAK, TERPOTONG, type Byte } from './jenis';

export interface Png {
  /** ukuran tersimpan, sebelum orientasi */
  w: number; h: number;
  bit: number;
  /** 0 abu, 2 RGB, 3 palet, 4 abu+alfa, 6 RGBA */
  tipe: number;
  interlace: boolean; animasi: boolean; orient: number;
  plte: Byte | null; trns: Byte | null; icc: Byte | null;
  /** warna primer dari chunk cICP (1 sRGB, 12 Display P3) */
  cicp: number | null;
  /** gAMA atau cHRM yang bukan sRGB dan tanpa profil: hanya browser yang bisa menerjemahkannya */
  gamaLain: boolean;
  idat: Byte[];
  chunk: { tipe: string; utuh: Byte }[];
}

const TABEL = /* @__PURE__ */ Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (b: Uint8Array) => { let c = -1; for (let i = 0; i < b.length; i++) c = TABEL[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
export const chunkPng = (tipe: string, d: Uint8Array): Byte => {
  const b = new Uint8Array(d.length + 12), v = new DataView(b.buffer);
  v.setUint32(0, d.length);
  for (let i = 0; i < 4; i++) b[4 + i] = tipe.charCodeAt(i);
  b.set(d, 8);
  v.setUint32(d.length + 8, crc(b.subarray(4, d.length + 8)));
  return b;
};
export const SALURAN: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const BIT: Record<number, number[]> = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] };
const CHRM_SRGB = [31270, 32900, 64000, 33000, 30000, 60000, 15000, 6000];

/** Kembangkan data zlib sampai `maks` byte (pengaman terhadap data yang mengembang tak wajar). */
const kembangkan = (d: Uint8Array, maks: number): Byte | null => {
  const L: Uint8Array[] = [];
  let n = 0;
  try {
    const u = new Unzlib((x) => { n += x.length; if (n > maks) throw new Error('terlalu besar'); L.push(x); });
    for (let i = 0; i < d.length; i += 16384) u.push(d.subarray(i, i + 16384), i + 16384 >= d.length);
  } catch {
    return null;
  }
  const b = new Uint8Array(n);
  n = 0;
  for (const x of L) { b.set(x, n); n += x.length; }
  return b;
};

export const bacaPng = (b: Byte): Png => {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const r: Png = { w: 0, h: 0, bit: 0, tipe: 0, interlace: false, animasi: false, orient: 1, plte: null, trns: null, icc: null, cicp: null, gamaLain: false, idat: [], chunk: [] };
  let srgb = false, gama = false;
  for (let p = 8; ;) {
    if (p + 12 > b.length) throw new GalatFile(TERPOTONG);
    const n = v.getUint32(p), tipe = latin(b, p + 4, p + 8), akhir = p + 12 + n;
    if (akhir > b.length) throw new GalatFile(TERPOTONG);
    const d = b.subarray(p + 8, p + 8 + n), utuh = b.subarray(p, akhir), penting = !(b[p + 4] & 32);
    if (crc(b.subarray(p + 4, p + 8 + n)) !== v.getUint32(p + 8 + n)) {
      if (penting) throw new GalatFile(RUSAK);
      p = akhir;
      continue;
    }
    if (!r.w && tipe !== 'IHDR') throw new GalatFile(RUSAK);
    if (tipe === 'IHDR') {
      r.w = v.getUint32(p + 8);
      r.h = v.getUint32(p + 12);
      [r.bit, r.tipe] = d.subarray(8);
      r.interlace = d[12] === 1;
      if (n !== 13 || !r.w || !r.h || !BIT[r.tipe]?.includes(r.bit) || d[12] > 1) throw new GalatFile(RUSAK);
    } else if (tipe === 'PLTE') r.plte = d;
    else if (tipe === 'tRNS') r.trns = d;
    else if (tipe === 'IDAT') r.idat.push(d);
    else if (tipe === 'acTL') r.animasi = true;
    else if (tipe === 'eXIf') r.orient = orientasi(d);
    else if (tipe === 'iCCP') r.icc = kembangkan(d.subarray(d.indexOf(0) + 2), 8e6);
    else if (tipe === 'cICP') r.cicp = d[0];
    else if (tipe === 'sRGB') srgb = true;
    else if (tipe === 'gAMA') gama ||= Math.abs(v.getUint32(p + 8) - 45455) > 500;
    else if (tipe === 'cHRM' && n === 32) gama ||= CHRM_SRGB.some((x, i) => Math.abs(v.getUint32(p + 8 + i * 4) - x) > 1000);
    r.chunk.push({ tipe, utuh });
    if (tipe === 'IEND') break;
    p = akhir;
  }
  if (!r.idat.length || (r.tipe === 3 && !r.plte)) throw new GalatFile(RUSAK);
  r.gamaLain = !r.icc && ((r.cicp !== null && r.cicp !== 1) || (r.cicp === null && !srgb && gama));
  return r;
};

/** Yang menentukan gambar dan warnanya. Bingkai animasi, EXIF, teks, dan tanggal tidak ikut. */
const PAKAI = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'cICP', 'sBIT']);
export const TANDA_PNG: Byte = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
export const bersihPng = (p: Png): Byte[] => [TANDA_PNG, ...p.chunk.filter((c) => PAKAI.has(c.tipe)).map((c) => c.utuh)];

const ADAM7 = [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]];

/** Balikkan filter satu baris. b[0] jenis filternya; u baris sebelumnya dengan bentuk sama. */
const lepasFilter = (b: Uint8Array, u: Uint8Array, bpp: number) => {
  const n = b.length;
  switch (b[0]) {
    case 0: return;
    case 1: for (let i = bpp + 1; i < n; i++) b[i] += b[i - bpp]; return;
    case 2: for (let i = 1; i < n; i++) b[i] += u[i]; return;
    case 3: for (let i = 1; i < n; i++) b[i] += (i > bpp ? b[i - bpp] : 0) + u[i] >> 1; return;
    case 4:
      for (let i = 1; i < n; i++) {
        const a = i > bpp ? b[i - bpp] : 0, c = i > bpp ? u[i - bpp] : 0, x = u[i];
        const pa = Math.abs(x - c), pb = Math.abs(a - c), pc = Math.abs(a + x - 2 * c);
        b[i] += pa <= pb && pa <= pc ? a : pb <= pc ? x : c;
      }
      return;
    default: throw new GalatFile(RUSAK);
  }
};

/** Panggil f untuk setiap baris dari atas ke bawah: data tanpa byte filter (hanya sah selama panggilan itu), nomor baris,
    dan jenis filter aslinya. Berhenti lebih awal bila f mengembalikan true. */
export const bacaBaris = (p: Png, f: (baris: Uint8Array, y: number, filter: number) => boolean | void): void => {
  const bpx = SALURAN[p.tipe] * p.bit, bpp = Math.max(1, bpx >> 3), panjang = Math.ceil(p.w * bpx / 8);
  const lintasan = (p.interlace ? ADAM7 : [[0, 0, 1, 1]]).map(([x0, y0, dx, dy]) => ({ x0, y0, dx, dy, w: Math.ceil((p.w - x0) / dx), h: Math.ceil((p.h - y0) / dy) })).filter((l) => l.w > 0 && l.h > 0);
  const penuh = p.interlace ? new Uint8Array(panjang * p.h) : null;
  let l = 0, y = 0, isi = 0, selesai = false;
  let kini = new Uint8Array(0), lalu = kini;
  const mulai = () => { const n = Math.ceil(lintasan[l].w * bpx / 8) + 1; kini = new Uint8Array(n); lalu = new Uint8Array(n); y = isi = 0; };
  const sebar = (o: Uint8Array) => { // titik-titik satu baris Adam7 ke tempatnya
    const { x0, y0, dx, dy, w } = lintasan[l], awal = (y0 + y * dy) * panjang;
    for (let x = 0; x < w; x++) {
      const t = (x0 + x * dx) * bpx;
      if (bpx >= 8) for (let i = 0; i < bpp; i++) penuh![awal + (t >> 3) + i] = o[1 + x * bpp + i];
      else {
        const s = x * bpx, nilai = o[1 + (s >> 3)] >> 8 - bpx - (s & 7) & (1 << bpx) - 1;
        penuh![awal + (t >> 3)] |= nilai << 8 - bpx - (t & 7);
      }
    }
  };
  const terima = (d: Uint8Array) => {
    for (let i = 0; i < d.length && !selesai;) {
      const n = Math.min(kini.length - isi, d.length - i);
      kini.set(d.subarray(i, i + n), isi);
      isi += n;
      i += n;
      if (isi < kini.length) return;
      const filter = kini[0];
      lepasFilter(kini, lalu, bpp);
      if (penuh) sebar(kini);
      else if (f(kini.subarray(1), y, filter)) selesai = true;
      [kini, lalu] = [lalu, kini];
      isi = 0;
      if (++y === lintasan[l].h) { if (++l === lintasan.length) selesai = true; else mulai(); }
    }
  };
  mulai();
  try {
    const u = new Unzlib(terima);
    for (const d of p.idat) for (let i = 0; i < d.length && !selesai; i += 65536) u.push(d.subarray(i, i + 65536));
  } catch (e) {
    throw e instanceof GalatFile || e instanceof RangeError ? e : new GalatFile(RUSAK);
  }
  if (!selesai) throw new GalatFile(TERPOTONG);
  if (penuh) for (let k = 0; k < p.h; k++) if (f(penuh.subarray(k * panjang, (k + 1) * panjang), k, 4)) return;
};

/** Ada titik yang tembus, bukan sekadar punya saluran alfa. */
export const adaTransparan = (p: Png): boolean => {
  const { tipe, bit, trns: t } = p;
  if (tipe < 4 && !t) return false;
  let ada = false;
  if (tipe >= 4) {
    const k = SALURAN[tipe] * bit >> 3, a = bit >> 3;
    bacaBaris(p, (b) => {
      for (let i = k - a; i < b.length; i += k) if (b[i] !== 255 || b[i + a - 1] !== 255) return (ada = true);
    });
  } else {
    const k = SALURAN[tipe], kunci = Array.from({ length: k }, (_, i) => t![i * 2] << 8 | t![i * 2 + 1]), maks = (1 << bit) - 1;
    bacaBaris(p, (b) => {
      const nilai = (n: number) => (bit === 16 ? b[n * 2] << 8 | b[n * 2 + 1] : b[n * bit >> 3] >> 8 - bit - (n * bit & 7) & maks);
      for (let x = 0; x < p.w; x++) {
        const v = nilai(x * k);
        if (tipe === 3 ? v < t!.length && t![v] < 255 : v === kunci[0] && (k === 1 || (nilai(x * 3 + 1) === kunci[1] && nilai(x * 3 + 2) === kunci[2]))) return (ada = true);
      }
    });
  }
  return ada;
};

/** Palet dengan warna tembusnya sudah dicampur putih. */
export const paletRata = (p: Png): Byte => {
  const o = p.plte!.slice(0, Math.floor(p.plte!.length / 3) * 3);
  for (let i = 0; i < o.length; i++) { const a = p.trns?.[i / 3 | 0] ?? 255; o[i] = Math.round((o[i] * a + 255 * (255 - a)) / 255); }
  return o;
};

/** PNG beralfa (jenis 4 dan 6) menjadi data IDAT tanpa alfa di atas putih. Titik yang pekat tidak berubah. */
export const ratakan = (p: Png): Byte[] => {
  const k = SALURAN[p.tipe], warna = k - 1, B = p.bit >> 3, maks = (1 << p.bit) - 1, bpp = warna * B, n = p.w * bpp;
  const L: Byte[] = [], z = new Zlib({ level: 6 }, (d) => { L.push(d as Byte); });
  let kini = new Uint8Array(n), lalu = new Uint8Array(n);
  bacaBaris(p, (b, y, f) => {
    for (let x = 0; x < p.w; x++) {
      const s = x * k * B;
      if (B === 1) {
        const a = b[s + warna];
        for (let i = 0; i < warna; i++) kini[x * warna + i] = a === 255 ? b[s + i] : Math.round((b[s + i] * a + 255 * (255 - a)) / 255);
      } else {
        const a = b[s + warna * 2] << 8 | b[s + warna * 2 + 1];
        for (let i = 0; i < warna; i++) {
          const c = b[s + i * 2] << 8 | b[s + i * 2 + 1], v = a === maks ? c : Math.round((c * a + maks * (maks - a)) / maks), t = (x * warna + i) * 2;
          kini[t] = v >> 8;
          kini[t + 1] = v & 255;
        }
      }
    }
    // filter yang dipilih pembuat file aslinya hampir selalu juga cocok di sini
    const o = new Uint8Array(n + 1);
    o[0] = f;
    if (!f) o.set(kini, 1);
    else for (let i = 0; i < n; i++) {
      const a = i >= bpp ? kini[i - bpp] : 0, u = lalu[i];
      if (f === 1) o[i + 1] = kini[i] - a;
      else if (f === 2) o[i + 1] = kini[i] - u;
      else if (f === 3) o[i + 1] = kini[i] - (a + u >> 1);
      else {
        const c = i >= bpp ? lalu[i - bpp] : 0, pa = Math.abs(u - c), pb = Math.abs(a - c), pc = Math.abs(a + u - 2 * c);
        o[i + 1] = kini[i] - (pa <= pb && pa <= pc ? a : pb <= pc ? u : c);
      }
    }
    z.push(o, y === p.h - 1);
    [kini, lalu] = [lalu, kini];
  });
  return L;
};
