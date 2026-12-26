/* Membaca satu file gambar menjadi keterangan yang seragam, sebelum gambarnya dibuka penuh. */
import { BATAS } from './batas';
import { ukuranTegak } from './exif';
import { lebar } from './icc';
import { GalatFile, kenali, tolak, type Byte, type JenisGambar } from './jenis';
import { bacaJpg, type Jpg } from './jpg';
import { bacaPng, bersihPng, type Png } from './png';
import { bacaWebp } from './webp';

export interface Gambar {
  jenis: JenisGambar | 'heic' | 'dng';
  /** ukuran setelah orientasi EXIF diterapkan */
  w: number; h: number;
  /** ukuran tersimpan */
  w0: number; h0: number;
  orient: number; animasi: boolean;
  /** warnanya bisa melebihi sRGB */
  lebar: boolean;
  /** isi file tanpa metadata dan tanpa bingkai animasi (kecuali WebP) */
  bersih: () => Byte[];
  jpg?: Jpg; png?: Png;
  /** Pembuka untuk jenis yang tidak dikenal semua browser: bitmap yang masih perlu `orient`, atau piksel yang sudah tegak. */
  buka?: () => Promise<ImageBitmap | ImageData>;
  /** ada bagian tembus pandang (HEIC) */
  alfa?: boolean;
  catatan?: string[];
  /** ukuran JPG kamera beresolusi penuh di dalam DNG */
  kamera?: [number, number];
}

export const batasPiksel = (n: number) => { if (n > BATAS.piksel) throw new GalatFile(`Resolusinya ${Math.ceil(n / 1e6)} MP, melebihi batas 50 MP. Pakai gambar yang lebih kecil.`); };

export const bacaGambar = (b: Byte): Gambar => {
  const jenis = kenali(b);
  if (jenis !== 'jpg' && jenis !== 'png' && jenis !== 'webp') throw tolak(jenis);
  const jpg = jenis === 'jpg' ? bacaJpg(b) : undefined, png = jenis === 'png' ? bacaPng(b) : undefined;
  const webp = jenis === 'webp' ? bacaWebp(b) : undefined, x = jpg ? { ...jpg, animasi: false } : png ?? webp!;
  batasPiksel(x.w * x.h);
  const [w, h] = ukuranTegak(x.w, x.h, x.orient);
  return {
    jenis, w, h, w0: x.w, h0: x.h, orient: x.orient, animasi: x.animasi,
    lebar: (!!x.icc && lebar(x.icc)) || (!!png && png.cicp !== null && png.cicp !== 1),
    bersih: () => (png ? bersihPng(png) : (x as { bagian: Byte[] }).bagian),
    jpg, png, alfa: webp?.alfa || undefined,
  };
};
