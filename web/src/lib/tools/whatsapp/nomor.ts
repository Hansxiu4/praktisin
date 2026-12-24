/* Membaca nomor WhatsApp yang diketik atau ditempel. Yang meragukan ditanya atau ditolak dengan contoh, tidak pernah ditebak.
   Hanya memeriksa bentuk nomor: terdaftar atau tidaknya di WhatsApp tidak bisa diketahui dari sini. */

export type BacaanNomor =
  | { jenis: 'kosong' }
  /** nomor: hanya angka, diawali kode negara, siap untuk wa.me */
  | { jenis: 'nomor'; nomor: string }
  /** kemungkinan maksud pengguna; dipakai hanya setelah ia menekan Ya */
  | { jenis: 'tanya'; nomor: string }
  | { jenis: 'galat'; pesan: string; contoh: string };

const MIN = 8, MAKS = 15;
const INDONESIA = 'Contoh: 0812 3456 7890.';
const LUAR = 'Contoh: +65 9123 4567.';
const galat = (pesan: string, contoh = INDONESIA): BacaanNomor => ({ jenis: 'galat', pesan, contoh });

/** Spasi (termasuk karakter arah teks dari buku kontak), titik, kurung, dan semua jenis tanda hubung. */
const HIASAN = /[\s.()\u00ad\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff\p{Pd}]/gu;
const PEMISAH = /[\r\n\t,;/|&]|\b(?:atau|dan)\b|(?=\+)/i;
const angka = (s: string) => s.replace(/\D/g, '').length;

export const bacaNomor = (teks: string): BacaanNomor => {
  const isi = teks.trim(), s = isi.replace(HIASAN, '');
  if (!s) return { jenis: 'kosong' };
  const dua = () => galat('Isi satu nomor saja.');
  if (isi.split(PEMISAH).filter((x) => angka(x) >= 6).length > 1) return dua();
  if (!/^[\d+]+$/.test(s)) return galat('Nomor diisi dengan angka saja.');
  if (s.lastIndexOf('+') > 0) return galat('Tanda + hanya boleh di awal nomor.');

  const plus = s[0] === '+';
  let d = plus ? s.slice(1) : s;
  let tanya = false;
  if (plus && d[0] === '0') return galat('Setelah tanda + harus ada kode negara.', 'Contoh: +62 812 3456 7890.');
  if (d.startsWith('00')) return galat('Ganti 00 di depan dengan tanda +.', LUAR);
  if (/^0628\d{8}/.test(d)) { d = d.slice(1); tanya = true; } // 0 dan 62 sekaligus
  else if (d[0] === '0') d = '62' + d.slice(1);
  else if (d.startsWith('620')) d = '62' + d.slice(3);
  else if (d[0] === '8' && !plus) { d = '62' + d; tanya = true; }
  else if (!plus && !d.startsWith('62') && d.length >= MIN) return galat('Nomor luar Indonesia perlu tanda + dan kode negara.', LUAR);

  if (d.length < MIN) return galat('Nomor ini terlalu pendek.');
  if (d.length > MAKS) return /\s\+?(?:0|62)/.test(isi) ? dua() : galat('Nomor ini terlalu panjang, paling banyak 15 angka.');
  return { jenis: tanya ? 'tanya' : 'nomor', nomor: d };
};

/** Bentuk yang mudah dicocokkan mata: +62 812-3456-7890. Panjang kode negara lain beragam, jadi tidak dipisah. */
export const tampilNomor = (n: string) => (n.startsWith('62') ? '+62 ' + n.slice(2).replace(/^(\d{3})(\d{1,4})(\d*)$/, (_, a, b, c) => [a, b, c].filter(Boolean).join('-')) : '+' + n);
