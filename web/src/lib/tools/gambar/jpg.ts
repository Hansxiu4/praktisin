/* Membaca struktur JPG dan membuang metadatanya (EXIF, GPS, XMP, IPTC, komentar, thumbnail, gambar tambahan) tanpa
   menyentuh tabel dan data gambarnya. Yang dipertahankan dari segmen aplikasi: JFIF, profil ICC, dan penanda Adobe,
   karena ketiganya menentukan warna. */
import { orientasi } from './exif';
import { GalatFile, latin, RUSAK, TERPOTONG, type Byte } from './jenis';

export interface Jpg {
  /** ukuran tersimpan, sebelum orientasi */
  w: number; h: number;
  komp: number; orient: number; adobe: boolean; icc: Byte | null;
  /** potongan file tanpa metadata; bila digabung menjadi JPG yang sah */
  bagian: Byte[];
}

const JARANG = 'JPG ini memakai jenis kompresi yang jarang dipakai dan tidak didukung browser. Simpan ulang sebagai JPG biasa.';
const JFIF_POLOS = 14;

export const bacaJpg = (b: Byte): Jpg => {
  const r: Jpg = { w: 0, h: 0, komp: 0, orient: 1, adobe: false, icc: null, bagian: [b.subarray(0, 2)] };
  const icc: Byte[] = [];
  let iccTotal = 0, scan = 0, p = 2;
  for (;;) {
    if (p + 2 > b.length) throw new GalatFile(TERPOTONG);
    if (b[p] !== 0xff) throw new GalatFile(RUSAK);
    const m = b[p + 1];
    if (m === 0xff) { p++; continue; } // byte pengisi
    if (m === 0xd9) break;
    if (p + 4 > b.length) throw new GalatFile(TERPOTONG);
    const n = b[p + 2] << 8 | b[p + 3], isi = p + 4, akhir = p + 2 + n;
    if (n < 2 || m < 0xc0) throw new GalatFile(RUSAK);
    if (akhir > b.length) throw new GalatFile(TERPOTONG);
    const seg = b.subarray(p, akhir), nama = latin(b, isi, Math.min(akhir, isi + 12));
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      if (m > 0xc2 || b[isi] !== 8) throw new GalatFile(JARANG);
      r.h = b[isi + 1] << 8 | b[isi + 2];
      r.w = b[isi + 3] << 8 | b[isi + 4];
      r.komp = b[isi + 5];
      if (!r.w || !r.h || ![1, 3, 4].includes(r.komp)) throw new GalatFile(RUSAK);
      r.bagian.push(seg);
    } else if (m === 0xda) {
      if (!r.w) throw new GalatFile(RUSAK);
      // data gambar berlanjut sampai penanda berikutnya; FF 00 dan RST adalah bagian datanya
      let q = akhir;
      for (;;) {
        q = b.indexOf(0xff, q);
        if (q < 0 || q + 1 >= b.length) throw new GalatFile(TERPOTONG);
        const x = b[q + 1];
        if (x === 0 || (x >= 0xd0 && x <= 0xd7)) q += 2;
        else if (x === 0xff) q++;
        else break;
      }
      if (q === akhir) throw new GalatFile(RUSAK);
      scan++;
      r.bagian.push(b.subarray(p, q));
      p = q;
      continue;
    } else if (m === 0xe0 && nama.startsWith('JFIF\0') && n >= 2 + JFIF_POLOS) {
      if (n === 2 + JFIF_POLOS) r.bagian.push(seg);
      else { // buang thumbnail di dalam JFIF
        const s = seg.slice(0, 4 + JFIF_POLOS);
        s[2] = 0; s[3] = 2 + JFIF_POLOS; s[16] = s[17] = 0;
        r.bagian.push(s);
      }
    } else if (m === 0xe1) {
      if (nama.startsWith('Exif\0')) r.orient = orientasi(b.subarray(isi + 6, akhir));
    } else if (m === 0xe2 && nama === 'ICC_PROFILE\0' && n > 16) {
      iccTotal = b[isi + 13];
      icc[b[isi + 12] - 1] = b.subarray(isi + 14, akhir);
      r.bagian.push(seg);
    } else if (m === 0xee && nama.startsWith('Adobe') && n >= 14) {
      r.adobe = true;
      r.bagian.push(seg);
    } else if (m < 0xe0 || m === 0xcc) r.bagian.push(seg); // tabel dan pengaturan dekoder
    p = akhir;
  }
  if (!scan) throw new GalatFile(TERPOTONG);
  r.bagian.push(b.subarray(p, p + 2)); // apa pun sesudah akhir gambar tidak ikut
  if (iccTotal && Array.from({ length: iccTotal }, (_, i) => icc[i]).every(Boolean)) r.icc = satukan(icc);
  return r;
};

export const satukan = (L: Uint8Array[]): Byte => {
  const b = new Uint8Array(L.reduce((s, x) => s + x.length, 0));
  let p = 0;
  for (const x of L) { b.set(x, p); p += x.length; }
  return b;
};
