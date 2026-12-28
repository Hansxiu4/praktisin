/* Utilitas byte untuk berkas gambar: ukuran piksel dari ukuran kertas, metadata dpi PNG (pHYs)
   dan JPG (JFIF). TypeScript murni, bisa diuji di Node. */

/** Batas luas canvas per halaman agar aman di iPhone/Safari (sekitar 16,7 juta piksel). */
export const MAX_PIXELS = 16_000_000;

export interface PixelSize { w: number; h: number; dpi: number; reduced: boolean }

/** Ukuran piksel dari ukuran kertas dalam pt (1/72 inci). Bila melebihi batas, dpi diturunkan. */
export const pixelSize = (W: number, H: number, dpi: number, max = MAX_PIXELS): PixelSize => {
  const at = (d: number) => [Math.round((W / 72) * d), Math.round((H / 72) * d)] as const;
  let [w, h] = at(dpi);
  let used = dpi;
  if (w * h > max) {
    used = Math.floor(dpi * Math.sqrt(max / (w * h)));
    [w, h] = at(used);
    while (w * h > max && used > 1) [w, h] = at(--used);
  }
  return { w, h, dpi: used, reduced: used < dpi };
};

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
/** CRC yang dilanjutkan dari potongan sebelumnya; mulai dari 0xffffffff dan dibalik di akhir. */
export const crcLanjut = (b: Uint8Array, c: number): number => {
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
  return c;
};
export const crc32 = (b: Uint8Array): number => (crcLanjut(b, 0xffffffff) ^ 0xffffffff) >>> 0;

const u32 = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const put32 = (b: Uint8Array, o: number, v: number) => { b[o] = v >>> 24; b[o + 1] = (v >>> 16) & 255; b[o + 2] = (v >>> 8) & 255; b[o + 3] = v & 255; };
const ascii = (b: Uint8Array, o: number, n: number) => String.fromCharCode(...b.subarray(o, o + n));
const SIG = [137, 80, 78, 71, 13, 10, 26, 10];

export const isPng = (b: Uint8Array) => SIG.every((v, i) => b[i] === v);

/** Daftar chunk PNG: [jenis, posisi awal, panjang total chunk]. */
export const pngChunks = (b: Uint8Array): [string, number, number][] => {
  const out: [string, number, number][] = [];
  for (let o = 8; o + 12 <= b.length;) {
    const len = u32(b, o);
    out.push([ascii(b, o + 4, 4), o, len + 12]);
    o += len + 12;
  }
  return out;
};

/** Ukuran PNG dari IHDR. */
export const pngSize = (b: Uint8Array) => ({ w: u32(b, 16), h: u32(b, 20) });

/** Sisipkan (atau ganti) chunk pHYs setelah IHDR agar ukuran cetak gambar benar. */
export const setPngDpi = (b: Uint8Array, dpi: number): Uint8Array => {
  if (!isPng(b)) throw new Error('Bukan berkas PNG');
  const ppm = Math.round(dpi / 0.0254);
  const ch = new Uint8Array(21);
  put32(ch, 0, 9);
  ch.set([112, 72, 89, 115], 4); // "pHYs"
  put32(ch, 8, ppm);
  put32(ch, 12, ppm);
  ch[16] = 1; // satuan: meter
  put32(ch, 17, crc32(ch.subarray(4, 17)));
  const parts: Uint8Array[] = [b.subarray(0, 8)];
  for (const [t, o, n] of pngChunks(b)) {
    if (t === 'pHYs') continue;
    parts.push(b.subarray(o, o + n));
    if (t === 'IHDR') parts.push(ch);
  }
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

/** dpi dari chunk pHYs (null bila tidak ada). */
export const pngDpi = (b: Uint8Array): number | null => {
  const c = pngChunks(b).find(([t]) => t === 'pHYs');
  if (!c || b[c[1] + 16] !== 1) return null;
  return Math.round(u32(b, c[1] + 8) * 0.0254);
};

/** Tulis dpi ke segmen JFIF (APP0); sisipkan segmen baru bila belum ada. */
export const setJpegDpi = (b: Uint8Array, dpi: number): Uint8Array => {
  if (b[0] !== 0xff || b[1] !== 0xd8) throw new Error('Bukan berkas JPG');
  const d = Math.min(65535, Math.max(1, Math.round(dpi)));
  if (b[2] === 0xff && b[3] === 0xe0 && ascii(b, 6, 5) === 'JFIF\0') {
    const out = b.slice();
    out[13] = 1; // satuan: inci
    out[14] = d >> 8; out[15] = d & 255;
    out[16] = d >> 8; out[17] = d & 255;
    return out;
  }
  const app0 = new Uint8Array([0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 1, d >> 8, d & 255, d >> 8, d & 255, 0, 0]);
  const out = new Uint8Array(b.length + app0.length);
  out.set(b.subarray(0, 2));
  out.set(app0, 2);
  out.set(b.subarray(2), 2 + app0.length);
  return out;
};

/** Info JPG: ukuran dan jumlah komponen warna (dari SOF) serta dpi JFIF. */
export const jpegInfo = (b: Uint8Array) => {
  let dpi: number | null = null;
  for (let o = 2; o + 4 <= b.length;) {
    if (b[o] !== 0xff) break;
    const m = b[o + 1];
    const len = (b[o + 2] << 8) | b[o + 3];
    if (m === 0xe0 && ascii(b, o + 4, 5) === 'JFIF\0' && b[o + 11] === 1) dpi = (b[o + 12] << 8) | b[o + 13];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m))
      return { h: (b[o + 5] << 8) | b[o + 6], w: (b[o + 7] << 8) | b[o + 8], comps: b[o + 9], dpi };
    o += 2 + len;
  }
  return null;
};
