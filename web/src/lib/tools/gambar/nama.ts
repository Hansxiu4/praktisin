/* Nama file hasil dan ukuran file yang mudah dibaca. */
const BYTE_NAMA = 200;

/** Nama tanpa ekstensi yang aman di semua sistem: tanpa karakter terlarang dan tidak terlalu panjang. Bisa kosong. */
export const bersihkanNama = (asli: string, ext: RegExp): string => {
  const polos = asli.replace(/[\p{Cc}\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, '').replace(ext, '').replace(/[\\/:*?"<>|]/g, '-').trim().replace(/[. ]+$/, '');
  const utf = new TextEncoder();
  const huruf = typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter('id').segment(polos)].map((s) => s.segment) : [...polos];
  let dasar = '', byte = 0, n = 0;
  for (const h of huruf) {
    byte += utf.encode(h).length;
    if (byte > BYTE_NAMA || ++n > 90) break;
    dasar += h;
  }
  return /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(dasar) ? '_' + dasar : dasar;
};

/** Nama hasil dari nama asli dengan ekstensi baru. `dipakai` mencatat nama yang sudah ada (tanpa beda huruf besar). */
export const namaHasil = (asli: string, ext: string, dipakai: Set<string>): string => {
  const dasar = bersihkanNama(asli, /\.(png|jpe?g|jfif|jpe|webp|hei[cf]s?|hif|dng)$/i) || 'gambar';
  for (let i = 1; ; i++) {
    const nama = `${dasar}${i > 1 ? ` (${i})` : ''}.${ext}`;
    if (dipakai.has(nama.toLowerCase())) continue;
    dipakai.add(nama.toLowerCase());
    return nama;
  }
};

export const ukuranFile = (n: number): string => (n < 1e6 ? (n ? Math.max(1, Math.round(n / 1024)) : 0) + ' KB' : (n / 1024 ** 2).toFixed(1).replace('.', ',') + ' MB');
export const ukuranPiksel = (w: number, h: number): string => `${w.toLocaleString('id-ID')} x ${h.toLocaleString('id-ID')} px`;

/** Nama PDF tanpa akhiran, untuk menamai hasilnya. */
export const dasarNama = (nama: string): string => bersihkanNama(nama, /\.pdf$/i) || 'dokumen';
/** Nama yang belum dipakai; kembarannya diberi nomor. */
export const namaUnik = (dasar: string, ext: string, dipakai: Set<string>): string => {
  for (let i = 1; ; i++) {
    const s = `${dasar}${i > 1 ? ` (${i})` : ''}.${ext}`;
    if (dipakai.has(s.toLowerCase())) continue;
    dipakai.add(s.toLowerCase());
    return s;
  }
};
