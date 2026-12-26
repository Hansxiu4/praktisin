/* Foto HP yang tidak dikenal semua browser, menjadi `Gambar` seperti jenis lain. */
import { denganDng, pratinjauPenuh } from './dng';
import { ukuranTegak } from './exif';
import { bacaHeic, sdr } from './heic';
import { GalatFile, kenali, TERPOTONG, type Byte } from './jenis';
import { bukaLibheif } from './libheif';
import { bacaGambar, batasPiksel, type Gambar } from './periksa';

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

/** DNG diolah flashraw pada resolusi penuh. `kamera`: pakai JPG buatan kamera di dalamnya bila resolusinya penuh. */
export const gambarDng = (b: Byte, kamera = false): Promise<Gambar> => denganDng(b, (r) => {
  const m = r.metadata, p = pratinjauPenuh(m);
  batasPiksel(m.width * m.height);
  if (r.tiles.some((t) => t.offset + t.byteLength > b.length)) throw new GalatFile(TERPOTONG);
  if (kamera && p) {
    const isi = b.slice(p.offset, p.offset + p.byteLength);
    if (kenali(isi) === 'jpg') {
      const g = bacaGambar(isi), [w, h] = ukuranTegak(g.w0, g.h0, p.orientation);
      return { ...g, w, h, orient: p.orientation };
    }
  }
  const [w, h] = ukuranTegak(m.width, m.height, m.orientation);
  return {
    jenis: 'dng', w, h, w0: w, h0: h, orient: 1, animasi: false, lebar: false, alfa: false, bersih: () => [b],
    kamera: p ? ukuranTegak(p.width, p.height, p.orientation) as [number, number] : undefined,
    catatan: kamera ? ['DNG ini tidak punya JPG kamera beresolusi penuh, jadi diolah dari RAW.'] : [],
    buka: () => denganDng(b, async (f) => {
      const x = await f.decode({ output: 'rgba8', corruptionPolicy: 'strict' });
      if (x.width !== w || x.height !== h) throw new GalatFile('Resolusi hasilnya tidak sama dengan DNG aslinya, jadi tidak disimpan. Ekspor sebagai JPG dari aplikasi kamera.');
      return new ImageData(x.data, w, h);
    }),
  };
});
