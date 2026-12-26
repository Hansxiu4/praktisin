/* Jenis file untuk Gabung PDF, ditentukan dari isinya. File yang belum bisa digabung ditolak dengan saran. */
import { GalatFile, kenali, latin, tolakan } from '../gambar/jenis';

const SIMPAN = (apa: string) => `File ${apa} belum bisa digabung. Buka di ${apa}, pilih Simpan Sebagai PDF, lalu pilih PDF-nya di sini.`;
/** Cari teks di seluruh file tanpa mengubah semuanya menjadi string sekaligus. */
const memuat = (b: Uint8Array, L: string[]) => {
  for (let i = 0; i < b.length; i += 32000) { const s = latin(b, i, i + 32100); if (L.some((x) => s.includes(x))) return true; }
  return false;
};
const utf16 = (s: string) => [...s].join('\0');

export const jenisGabung = (b: Uint8Array): 'pdf' | 'gambar' => {
  const j = kenali(b);
  if (j === 'jpg' || j === 'png' || j === 'webp') return 'gambar';
  // sebagian PDF diawali sampah pendek; pembaca PDF menerimanya sampai 1.024 byte
  if (j === 'pdf' || latin(b, 0, 1029).includes('%PDF-')) return 'pdf';
  const awal = latin(b, 0, 8);
  if (awal.startsWith('{\\rtf')) throw new GalatFile(SIMPAN('Word'));
  const zip = awal.startsWith('PK\x03\x04');
  if (zip || awal === '\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1') {
    if (memuat(b, [zip ? 'word/' : utf16('WordDocument')])) throw new GalatFile(SIMPAN('Word'));
    if (memuat(b, zip ? ['xl/'] : [utf16('Workbook'), utf16('Book')])) throw new GalatFile(SIMPAN('Excel'));
    if (memuat(b, [zip ? 'ppt/' : utf16('PowerPoint')])) throw new GalatFile(SIMPAN('PowerPoint'));
    throw new GalatFile(zip ? 'File ZIP atau dokumen lain belum bisa digabung. Buka dulu isinya, lalu simpan sebagai PDF.' : 'Dokumen ini belum bisa digabung. Simpan dulu sebagai PDF dari aplikasi asalnya.');
  }
  throw new GalatFile(j === 'lain' ? 'File ini bukan PDF atau gambar yang dikenali. Simpan sebagai PDF dari aplikasi asalnya.' : tolakan(j));
};
