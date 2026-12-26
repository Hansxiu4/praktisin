/* DNG dibuka flashraw (Rust, wasm dari situs sendiri) dalam satu utas: GitHub Pages tidak menyediakan cross-origin isolation.
   Varian JPEG XL yang lebih besar dimuat flashraw sendiri, hanya saat ada file yang memakainya. */
import type { FlashRaw, PreviewDescriptor, RawMetadata } from 'flashraw';
import { GalatFile, RUSAK, TERPOTONG, type Byte } from './jenis';

const MUAT = 'Pembuka DNG gagal dimuat. Periksa koneksi internetmu, lalu pilih ulang file ini.';
const PESAN: Record<string, string> = {
  CorruptFile: TERPOTONG,
  UnsupportedCompression: 'DNG ini memakai kompresi yang belum didukung. Ekspor fotonya sebagai JPG dari aplikasi kamera.',
  CameraUnsupported: 'DNG dari kamera ini belum didukung. Ekspor fotonya sebagai JPG dari aplikasi kamera.',
  OutOfMemory: 'Perangkat ini tidak sanggup mengolah foto ini pada resolusi penuh. Foto tidak diperkecil diam-diam; coba di komputer.',
  NotAvailable: MUAT, Io: MUAT,
};
PESAN.LimitExceeded = PESAN.OutOfMemory;
export const galatDng = (e: unknown): GalatFile => (e instanceof GalatFile ? e : new GalatFile(PESAN[(e as { kind?: string } | null)?.kind ?? ''] ?? RUSAK));

/** JPG buatan kamera di dalam DNG, bila resolusinya setara fotonya (selisih pinggiran sampai 1%). */
export const pratinjauPenuh = (m: Pick<RawMetadata, 'width' | 'height' | 'previews'>): PreviewDescriptor | null => {
  const sisi = (x: { width: number; height: number }) => [Math.max(x.width, x.height), Math.min(x.width, x.height)], [a, b] = sisi(m);
  const dekat = (p: number, q: number) => Math.abs(p - q) <= q * 0.011;
  return m.previews.find((p) => p.encoding === 'jpeg' && dekat(sisi(p)[0], a) && dekat(sisi(p)[1], b)) ?? null;
};

/** Buka DNG, jalankan f, lalu lepaskan memorinya. */
export const denganDng = async <T>(b: Byte, f: (r: FlashRaw) => T | Promise<T>): Promise<T> => {
  const F = await import('flashraw').then(async (m) => { await m.init({ threads: false }); return m; }).catch(() => { throw new GalatFile(MUAT); });
  let r: FlashRaw | undefined;
  try {
    r = await F.FlashRaw.open(b);
    return await f(r);
  } catch (e) {
    throw galatDng(e);
  } finally {
    r?.close();
  }
};
