/* Pembuka HEIC cadangan untuk browser yang tidak mengenal HEIC. libheif (LGPL-3.0) dimuat dari situs ini saat pertama dibutuhkan;
   berkas .wasm-nya terbit apa adanya dari paket libheif-js sehingga bisa diganti dengan build lain. */
import { GalatFile, type Byte } from './jenis';

interface Foto { get_width(): number; get_height(): number; is_primary(): boolean; display(d: { data: Uint8ClampedArray; width: number; height: number }, f: (d: unknown) => void): void; free(): void }
interface Libheif { HeifDecoder: new () => { decoder: unknown; decode(b: Uint8Array): Foto[] }; heif_context_free(c: unknown): void }

let mesin: Promise<Libheif> | null = null;
const muat = () => mesin ??= (async () => {
  const [m, r] = await Promise.all([import('libheif-js/libheif-wasm/libheif.js'), fetch(new URL('libheif-js/libheif-wasm/libheif.wasm', import.meta.url))]);
  if (!r.ok) throw new Error(String(r.status));
  return (m.default as (o: { wasmBinary: ArrayBuffer }) => Libheif)({ wasmBinary: await r.arrayBuffer() });
})().catch(() => {
  mesin = null;
  throw new GalatFile('Pembuka HEIC gagal dimuat. Periksa koneksi internetmu, lalu coba lagi.');
});

/** Piksel RGBA foto utama. libheif sudah menerapkan potongan, putaran, dan cermin dari file. */
export const bukaLibheif = async (b: Byte): Promise<{ data: Uint8ClampedArray<ArrayBuffer>; w: number; h: number }> => {
  const H = await muat(), d = new H.HeifDecoder();
  let L: Foto[] = [];
  try {
    L = d.decode(b);
    const f = L.find((x) => x.is_primary()) ?? L[0];
    if (!f) throw new GalatFile('Foto HEIC ini tidak bisa dibuka. Filenya rusak atau memakai jenis kompresi yang belum didukung.');
    const w = f.get_width(), h = f.get_height(), data = new Uint8ClampedArray(w * h * 4);
    const jadi = await new Promise((ok) => f.display({ data, width: w, height: h }, ok));
    if (!jadi) throw new GalatFile('Foto HEIC ini rusak atau tidak lengkap. Salin ulang dari HP-nya.');
    return { data, w, h };
  } finally {
    for (const f of L) f.free();
    if (d.decoder) H.heif_context_free(d.decoder);
  }
};
