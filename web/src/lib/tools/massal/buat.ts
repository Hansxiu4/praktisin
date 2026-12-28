/* Membuat sertifikat di Worker dengan tata letak dan penulis PDF yang sama dengan editor, jadi tiap halaman sama dengan sertifikat satuan. */
import { fileName } from '@/lib/documents/state';
import type { DocState } from '@/lib/documents/types';
import { renderPdfBuffer, type FontLoader } from '@/lib/engine/pdf';
import { bukaPdf } from '../gabung/pdf';
import { GalatFile, latin } from '../gambar/jenis';
import { ukuranFile } from '../gambar/nama';
import { buatZip, type FileZip } from '../zip/zip';
import { susunSatu, type Orang } from './susun';

const MAKS_ZIP = 50 * 1024 ** 2;
export type CaraMassal = 'pdf' | 'zip';
export interface HasilMassal { blob: Blob; jumlah: number }
const TIDAK_LENGKAP = 'Hasilnya tidak lengkap, jadi tidak disimpan. Coba lagi.';

export const buatMassal = async (S: DocState, orang: Orang[], cara: CaraMassal, maju?: (i: number, nama: string) => void, font?: FontLoader): Promise<HasilMassal> => {
  const jumlah = orang.length;
  if (cara === 'pdf') {
    const pages = [];
    let W = 0, H = 0;
    for (const [i, o] of orang.entries()) {
      maju?.(i, o.name);
      const d = susunSatu(S, o);
      ({ W, H } = d);
      pages.push(...d.pages);
    }
    const b = new Uint8Array(await renderPdfBuffer({ pages, W, H }, `Sertifikat ${jumlah} orang`, font));
    if ((await bukaPdf(b)).daun.length !== jumlah) throw new GalatFile(TIDAK_LENGKAP);
    return { blob: new Blob([b], { type: 'application/pdf' }), jumlah };
  }
  const files: FileZip[] = [];
  for (const [i, o] of orang.entries()) {
    maju?.(i, o.name);
    const name = fileName('sertifikat', { ...S.data, ...o }), b = new Uint8Array(await renderPdfBuffer(susunSatu(S, o), name.replace(/\.pdf$/, ''), font));
    if (latin(b, 0, 5) !== '%PDF-' || !latin(b, b.length - 32, b.length).includes('%%EOF')) throw new GalatFile(TIDAK_LENGKAP);
    // setiap PDF membawa logo dan tanda tangannya sendiri, jadi ukurannya bisa jauh melebihi satu PDF
    if (!i && b.length * jumlah > MAKS_ZIP) throw new GalatFile(`ZIP-nya akan sekitar ${ukuranFile(b.length * jumlah)}, melebihi batas 50 MB, karena logo dan tanda tangan tersimpan di setiap PDF. Pilih Satu PDF, bagi daftarnya, atau pakai logo yang lebih kecil.`);
    files.push({ name, file: new Blob([b]) });
  }
  return { blob: (await buatZip(files)).blob, jumlah };
};
