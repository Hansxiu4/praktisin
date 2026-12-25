/* Membaca satu file gambar menjadi keterangan yang seragam, sebelum gambarnya dibuka penuh. */
import { BATAS } from './batas';
import { ukuranTegak } from './exif';
import { lebar } from './icc';
import { GalatFile, kenali, tolakan, type Byte, type JenisGambar } from './jenis';
import { bacaJpg, type Jpg } from './jpg';
import { bacaPng, bersihPng, type Png } from './png';
import { bacaWebp } from './webp';

export interface Gambar {
  jenis: JenisGambar;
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
}

export const bacaGambar = (b: Byte): Gambar => {
  const jenis = kenali(b);
  if (jenis !== 'jpg' && jenis !== 'png' && jenis !== 'webp') throw new GalatFile(tolakan(jenis));
  const jpg = jenis === 'jpg' ? bacaJpg(b) : undefined, png = jenis === 'png' ? bacaPng(b) : undefined;
  const x = jpg ? { ...jpg, animasi: false } : png ?? bacaWebp(b);
  if (x.w * x.h > BATAS.piksel) throw new GalatFile(`Resolusinya ${Math.ceil(x.w * x.h / 1e6)} MP, melebihi batas 50 MP. Pakai gambar yang lebih kecil.`);
  const [w, h] = ukuranTegak(x.w, x.h, x.orient);
  return {
    jenis, w, h, w0: x.w, h0: x.h, orient: x.orient, animasi: x.animasi,
    lebar: (!!x.icc && lebar(x.icc)) || (!!png && png.cicp !== null && png.cicp !== 1),
    bersih: () => (png ? bersihPng(png) : (x as { bagian: Byte[] }).bagian),
    jpg, png,
  };
};
