/* Mesin Atur PDF di Worker. Halamannya disalin oleh mesin Gabung PDF, jadi isinya tidak digambar atau dikompres ulang. */
import { bukaPdf, gabungan, type Sumber } from '../gabung/pdf';
import { BATAS_SATU_PDF } from '../gambar/batas';
import { GalatFile, kenali, latin, type Byte } from '../gambar/jenis';
import { dasarNama, namaUnik } from '../gambar/nama';
import type { Hal } from './halaman';
import { sebutHalaman } from './halaman';

export interface FilePdf { nama: string; blob: Blob; halaman: number }

/** Tolak yang bukan PDF. PDF boleh diawali sampah pendek, seperti di pembaca PDF lain. */
export const jenisPdf = (b: Uint8Array): void => {
  if (!b.length) throw new GalatFile('File ini kosong (0 byte). Unduh atau salin ulang filenya.');
  if (latin(b, 0, 1029).includes('%PDF-')) return;
  const j = kenali(b);
  throw new GalatFile(j === 'jpg' || j === 'png' || j === 'webp' || j === 'heic' ? 'Ini gambar, bukan PDF. Ubah dulu di Gambar ke PDF.' : 'File ini bukan PDF. Simpan sebagai PDF dari aplikasi asalnya, lalu pilih hasilnya.');
};

/** Satu PDF per bagian. Satu bagian saja berarti susunan baru dari file yang sama. */
export const aturPdf = async (b: Byte, nama: string, bagian: Hal[][], maju?: (i: number, nama: string) => void): Promise<FilePdf[]> => {
  const dasar = dasarNama(nama), dipakai = new Set<string>(), lewat = new Set<number>(), hasil: FilePdf[] = [];
  let S: Sumber | null = null;
  for (const [i, L] of bagian.entries()) {
    const n = namaUnik(bagian.length > 1 ? `${dasar}-hal-${sebutHalaman(L)}` : `${dasar}-diatur`, 'pdf', dipakai);
    maju?.(i, n);
    // menyalin halaman mengubah sumbernya, jadi halaman yang sudah pernah dipakai butuh sumber baru
    if (!S || L.some((h) => lewat.has(h.n))) { S = await bukaPdf(b); lewat.clear(); }
    L.forEach((h) => lewat.add(h.n));
    const g = await gabungan(BATAS_SATU_PDF.halaman);
    await g.pdf(S, L.map((h) => h.n), () => maju?.(i, n), L.map((h) => h.putar));
    hasil.push({ nama: n, blob: new Blob([await g.selesai()], { type: 'application/pdf' }), halaman: L.length });
  }
  return hasil;
};
