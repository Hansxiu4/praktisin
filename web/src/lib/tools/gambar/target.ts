/* Pilihan Kompres Gambar yang dibaca halaman. Terpisah dari kompres.ts supaya penulis PNG tidak ikut dimuat di awal. */
export type Mutu = 'tinggi' | 'seimbang' | 'kecil';

/** Isian target dalam KB (1 KB = 1.000 byte) menjadi byte: 10 KB sampai 25.000 KB. null bila tidak jelas. */
export const bacaTarget = (s: string): number | null => {
  const m = /^\s*(\d+|\d{1,3}(?:\.\d{3})+)\s*(?:kb)?\s*$/i.exec(s), n = m ? +m[1].replaceAll('.', '') : 0;
  return n >= 10 && n <= 25000 ? n * 1000 : null;
};
