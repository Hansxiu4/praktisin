/* Membaca ukuran, orientasi, dan profil warna WebP, serta membuang EXIF dan XMP agar orientasi hanya diterapkan sekali. */
import { orientasi } from './exif';
import { GalatFile, latin, RUSAK, TERPOTONG, type Byte } from './jenis';

export interface Webp { w: number; h: number; orient: number; animasi: boolean; alfa: boolean; icc: Byte | null; bagian: Byte[] }

export const bacaWebp = (b: Byte): Webp => {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const r: Webp = { w: 0, h: 0, orient: 1, animasi: false, alfa: false, icc: null, bagian: [] };
  if (b.length < 20) throw new GalatFile(TERPOTONG);
  const akhir = 8 + v.getUint32(4, true);
  if (akhir > b.length) throw new GalatFile(TERPOTONG);
  let ada = false;
  for (let p = 12; p + 8 <= akhir;) {
    const t = latin(b, p, p + 4), n = v.getUint32(p + 4, true), d = b.subarray(p + 8, p + 8 + n), lanjut = p + 8 + n + (n & 1);
    if (p + 8 + n > akhir) throw new GalatFile(TERPOTONG);
    let seg = b.subarray(p, Math.min(lanjut, akhir));
    if (t === 'VP8X' && n >= 10) {
      r.animasi = !!(d[0] & 2);
      r.alfa = !!(d[0] & 16);
      r.w = 1 + (d[4] | d[5] << 8 | d[6] << 16);
      r.h = 1 + (d[7] | d[8] << 8 | d[9] << 16);
      seg = seg.slice();
      seg[8] &= ~0x0c; // penanda EXIF dan XMP
    } else if (t === 'VP8 ' && n >= 10) {
      ada = true;
      if (!r.w) { r.w = v.getUint16(p + 14, true) & 0x3fff; r.h = v.getUint16(p + 16, true) & 0x3fff; }
    } else if (t === 'VP8L' && n >= 5) {
      ada = true;
      const x = v.getUint32(p + 9, true);
      r.alfa ||= !!(x >>> 28 & 1);
      if (!r.w) { r.w = 1 + (x & 0x3fff); r.h = 1 + (x >>> 14 & 0x3fff); }
    } else if (t === 'ANMF') ada = true;
    else if (t === 'ICCP') r.icc = d;
    else if (t === 'EXIF') r.orient = orientasi(latin(d, 0, 4) === 'Exif' ? d.subarray(6) : d);
    if (t !== 'EXIF' && t !== 'XMP ') r.bagian.push(seg);
    p = lanjut;
  }
  if (!ada || !r.w || !r.h) throw new GalatFile(RUSAK);
  const kepala = b.slice(0, 12);
  new DataView(kepala.buffer).setUint32(4, 4 + r.bagian.reduce((s, x) => s + x.length, 0), true);
  r.bagian.unshift(kepala);
  return r;
};
