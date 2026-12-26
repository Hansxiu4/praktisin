import { bersihkanNama } from '../gambar/nama';

export const NAMA_AWAL = 'gabungan.pdf';
/** Nama file hasil dari yang diketik pengguna, selalu berakhiran .pdf. */
export const namaGabungan = (ketikan: string): string => (bersihkanNama(ketikan.trim(), /\.pdf$/i) || 'gabungan') + '.pdf';
