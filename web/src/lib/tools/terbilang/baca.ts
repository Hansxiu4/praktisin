/* Pembaca angka Rupiah dari ketikan atau tempelan: titik = ribuan, koma = sen. Fungsi murni.
   Tidak pernah menebak: tulisan yang bisa berarti dua hal (mis. 1.5 atau 1,500) ditolak dengan contoh yang benar. */

export type Angka = { jenis: 'angka'; rupiah: number; sen: number };
export type Bacaan = Angka | { jenis: 'kosong' } | { jenis: 'galat'; pesan: string; contoh: string };

export const MAKS = 999_999_999_999_999;

const galat = (pesan: string, contoh: string): Bacaan => ({ jenis: 'galat', pesan, contoh });

/** Semua bentuk tanda minus: tanda hubung, tanda pisah, dan minus Unicode. */
const MINUS = '\\-\\u2010-\\u2015\\u2212\\ufe58\\ufe63\\uff0d';
/** Huruf tak terlihat yang ikut tersalin dari halaman web atau Excel. */
const HAMPA = /[\u200b-\u200f\u2060\ufeff]/g;

const RE = {
  awalan: /^(?:rp|idr)\.?\s*/i,
  /** penutup lazim "Rp5.000,-": nol sen, bukan bilangan negatif */
  strip: new RegExp(`,\\s*[${MINUS}]{1,2}$`),
  negatif: new RegExp(`^[${MINUS}(]|[${MINUS}]$`),
  polos: /^\d+$/,
  /** 1 500 000: satu angka dengan spasi sebagai pemisah ribuan (spasi biasa atau tak terputus, bukan baris atau tab) */
  spasi: /^\d{1,3}(?:[^\S\r\n\t]\d{3})+$/,
  ribuan: /^\d{1,3}(?:\.\d{3})+$/,
};

export const bacaAngka = (teks: string): Bacaan => {
  let s = teks.replace(HAMPA, '').trim().replace(RE.awalan, '');
  if (!s) return { jenis: 'kosong' };

  s = s.replace(RE.strip, '');
  if (/\d/.test(s) && RE.negatif.test(s))
    return galat('Angka negatif tidak punya terbilang. Tulis tanpa tanda minus atau kurung.', 'Contoh: 5.000');
  if (/[^\d.,\s]/.test(s) || !/\d/.test(s)) return galat('Isi dengan angka saja, tanpa huruf atau simbol lain.', 'Contoh: 1.500.000 atau Rp1.500.000');
  if (RE.spasi.test(s)) return galat('Hapus spasi di antara angka. Pakai titik untuk memisahkan ribuan.', 'Contoh: 1.500.000');
  /* mis. dua sel Excel: menyarankan hapus spasi akan menggabungkan keduanya */
  if (/\s/.test(s)) return galat('Ada lebih dari satu angka. Masukkan satu angka saja.', 'Contoh: 1.500.000');

  const koma = s.split(',').length - 1;
  if (koma && s.lastIndexOf('.') > s.indexOf(','))
    return galat('Titik dan koma tertukar. Titik untuk ribuan, koma untuk sen.', koma > 1 ? 'Contoh: 1.500.000,00' : 'Contoh: 1.500,00');
  if (koma > 1) return galat('Koma hanya untuk sen dan ditulis satu kali. Pakai titik untuk ribuan.', 'Contoh: 1.500.000 atau 1.500.000,50');

  const [bulat, pecahan] = s.split(',');
  if (!bulat) return galat('Tulis angka sebelum koma. Koma memisahkan rupiah dan sen.', 'Contoh: 0,50');
  /* 0.500 kemungkinan besar setengah dalam penulisan Inggris, jadi tidak dibaca lima ratus */
  if (!RE.polos.test(bulat) && (!RE.ribuan.test(bulat) || /^0+\./.test(bulat)))
    return galat('Letak titik belum tepat. Titik untuk tiap tiga angka, koma untuk sen.', 'Contoh: 1.500.000 atau 1,50');
  if (pecahan === '') return galat('Angka sen setelah koma belum diisi. Hapus komanya bila tidak ada sen.', 'Contoh: 1.500,50');
  if (pecahan && pecahan.length > 2)
    return galat('Sen paling banyak dua angka setelah koma. Untuk ribuan, pakai titik.', 'Contoh: 1.500 atau 1.250,50');

  const digit = bulat.replace(/\./g, '').replace(/^0+(?=\d)/, '');
  const sen = pecahan ? +pecahan.padEnd(2, '0') : 0;
  if (digit.length > 15 || (+digit === MAKS && sen))
    return galat('Angka terlalu besar. Batasnya 999.999.999.999.999.', 'Contoh angka terbesar: 999.999.999.999.999');
  return { jenis: 'angka', rupiah: +digit, sen };
};
