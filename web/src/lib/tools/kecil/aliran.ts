/* Membuka aliran data PDF, termasuk penyaring baris (Predictor) yang tidak diterapkan @cantoo/pdf-lib. */
import type { PDFDict, PDFObject, PDFRawStream } from '@cantoo/pdf-lib';
import type { Byte } from '../gambar/jenis';

type Lib = typeof import('@cantoo/pdf-lib');
const angka = (L: Lib, d: PDFDict, k: string, bila: number) => { const n = d.lookup(L.PDFName.of(k)); return n instanceof L.PDFNumber ? n.asNumber() : bila; };

/** Batalkan penyaring baris TIFF (2) dan PNG (10 sampai 15). */
export const tanpaSaringan = (b: Uint8Array, jenis: number, warna: number, bit: number, kolom: number): Uint8Array => {
  if (jenis < 2) return b;
  const n = Math.ceil(warna * bit * kolom / 8), bpp = Math.max(1, warna * bit >> 3);
  if (jenis === 2) {
    if (bit !== 8) throw new Error('Saringan TIFF hanya untuk 8 bit');
    const o = b.slice();
    for (let y = 0; y + n <= o.length; y += n) for (let i = bpp; i < n; i++) o[y + i] += o[y + i - bpp];
    return o;
  }
  const baris = Math.ceil(b.length / (n + 1)), o = new Uint8Array(baris * n);
  for (let y = 0; y < baris; y++) {
    const s = y * (n + 1), t = y * n, f = b[s];
    if (f > 4) throw new Error('Saringan PNG tidak dikenal');
    for (let i = 0; i < n; i++) {
      const a = i >= bpp ? o[t + i - bpp] : 0, u = y ? o[t + i - n] : 0, c = y && i >= bpp ? o[t + i - n - bpp] : 0;
      let k = 0;
      if (f === 1) k = a;
      else if (f === 2) k = u;
      else if (f === 3) k = a + u >> 1;
      else if (f === 4) { const pa = Math.abs(u - c), pb = Math.abs(a - c), pc = Math.abs(a + u - 2 * c); k = pa <= pb && pa <= pc ? a : pb <= pc ? u : c; }
      o[t + i] = (b[s + 1 + i] ?? 0) + k;
    }
  }
  return o;
};

/** Isi aliran yang sudah dibuka. Melempar bila cara kompresinya tidak dikenal, mis. JPG. */
export const uraikan = (L: Lib, s: PDFRawStream): Byte => {
  const satu = (o?: PDFObject) => { if (!(o instanceof L.PDFArray)) return o; if (o.size() === 1) return o.lookup(0); return undefined; };
  const b = L.decodePDFRawStream(s).decode(), P = s.dict.lookup(L.PDFName.of('DecodeParms')), d = satu(P);
  if (P instanceof L.PDFArray && P.size() > 1 && P.asArray().some((_, i) => { const x = P.lookup(i); return x instanceof L.PDFDict && angka(L, x, 'Predictor', 1) > 1; })) throw new Error('Saringan bertingkat');
  return (d instanceof L.PDFDict ? tanpaSaringan(b, angka(L, d, 'Predictor', 1), angka(L, d, 'Colors', 1), angka(L, d, 'BitsPerComponent', 8), angka(L, d, 'Columns', 1)) : b) as Byte;
};
