/* Foto HP yang tidak dikenal semua browser, menjadi `Gambar` seperti jenis lain. */
import { bacaHeic, sdr } from './heic';
import type { Byte } from './jenis';
import { bukaLibheif } from './libheif';
import { batasPiksel, type Gambar } from './periksa';

/** HEIC dibuka browser bila bisa (Safari) dan resolusinya cocok; selain itu oleh libheif. */
export const gambarHeic = (b: Byte): Gambar => {
  const x = bacaHeic(b);
  batasPiksel(x.w * x.h);
  return {
    jenis: 'heic', w: x.w, h: x.h, w0: x.w0, h0: x.h0, orient: x.orient, animasi: false, lebar: x.p3, alfa: x.alfa, bersih: () => [b],
    catatan: [
      x.hdr ? 'Foto HDR: warnanya disesuaikan ke layar biasa, jadi bisa tampak berbeda dari di HP.' : '',
      x.bit > 8 ? `Warna ${x.bit} bit menjadi 8 bit.` : '',
      x.banyak ? 'File ini berisi beberapa foto: hanya foto utamanya yang diubah.' : '',
      x.profilLain ? 'Profil warnanya jarang dipakai, jadi warnanya bisa sedikit berbeda.' : '',
    ].filter(Boolean),
    buka: async () => {
      const bmp = x.netral ? await createImageBitmap(new Blob([x.netral()], { type: 'image/heic' })).catch(() => null) : null;
      if (bmp?.width === x.w0 && bmp.height === x.h0) return bmp;
      bmp?.close();
      const { data, w, h } = await bukaLibheif(b);
      if (x.hdr) sdr(data, x.hdr, x.primer);
      return new ImageData(data, w, h, { colorSpace: x.p3 ? 'display-p3' : 'srgb' });
    },
  };
};
