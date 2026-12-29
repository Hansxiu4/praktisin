/* Kunci PDF dengan AES-256 (revisi 6), dan Lepas sandi. Dokumennya utuh: hanya ditulis ulang. Sandi tidak pernah disimpan. */
import { GalatFile, type Byte } from '../gambar/jenis';
import { bukaPdf, jaga, periksaPdf } from './pdf';

const GAGAL = 'PDF terkunci tidak lolos pemeriksaan, jadi tidak disimpan. Coba lagi.', GAGAL_LEPAS = 'PDF tanpa sandi tidak lolos pemeriksaan, jadi tidak disimpan. Coba lagi.';
/** Semua izin diberikan: tool ini mengunci pembukaan file, bukan membatasi pencetakan atau penyalinan. */
const IZIN = { printing: 'highResolution', modifying: true, copying: true, annotating: true, fillingForms: true, contentAccessibility: true, documentAssembly: true } as const;

export const kunciPdf = (b: Byte, sandi: string, maju?: () => void): Promise<{ blob: Blob; halaman: number }> => jaga(async () => {
  const { doc, daun } = await bukaPdf(b), halaman = daun.length;
  try {
    doc.encrypt({ userPassword: sandi, ownerPassword: sandi, permissions: IZIN, algorithm: 'AES-256' });
  } catch (e) {
    throw /PDF\/A/.test((e as Error).message) ? new GalatFile('PDF ini berformat arsip (PDF/A), yang tidak boleh diberi sandi. Cetak ulang ke PDF biasa, lalu kunci hasilnya.') : e;
  }
  const h = (await doc.save({ addDefaultPage: false, updateFieldAppearances: false, objectsPerTick: 1500 })) as Byte;
  maju?.();
  // hasilnya harus menolak dibuka tanpa sandi, menolak sandi lain, dan utuh dengan sandi yang benar
  const cek = async (s?: string) => { const r = await periksaPdf(h, s, true); maju?.(); return r; };
  if ((await cek()).minta !== 'sandi' || (await cek(sandi + 'x')).minta !== 'salah' || (await cek(sandi)).halaman !== halaman) throw new GalatFile(GAGAL);
  return { blob: new Blob([h], { type: 'application/pdf' }), halaman };
});

/** Lepas sandi: `b` adalah salinan yang sudah dibuka `periksaPdf` dengan sandi yang benar (yang dibatasi pemiliknya sudah ditolak di sana).
    Tidak ada sandi yang dibuka di sini; salinannya hanya diserahkan bila benar-benar tanpa sisa enkripsi dan halamannya lengkap. */
export const lepasSandi = (b: Byte, halaman: number, maju?: () => void): Promise<{ blob: Blob; halaman: number }> => jaga(async () => {
  const L = await import('@cantoo/pdf-lib'), doc = await L.PDFDocument.load(b, { updateMetadata: false, parseSpeed: 1500, ignoreEncryption: true });
  maju?.();
  const sisa = doc.isEncrypted || !!doc.context.trailerInfo.Encrypt || doc.context.enumerateIndirectObjects().some(([, o]) => o instanceof L.PDFInvalidObject || (o instanceof L.PDFRawStream && o.dict.has(L.PDFName.of('Encrypt'))));
  if (sisa || (await bukaPdf(b)).daun.length !== halaman) throw new GalatFile(GAGAL_LEPAS);
  return { blob: new Blob([b], { type: 'application/pdf' }), halaman };
});
