/* Mengenali jenis file dari isinya. Nama dan tipe yang dilaporkan browser tidak dipercaya. */

/** Byte milik satu ArrayBuffer biasa, sehingga bisa langsung menjadi bagian Blob. */
export type Byte = Uint8Array<ArrayBuffer>;
export type JenisGambar = 'jpg' | 'png' | 'webp';
export type Jenis = JenisGambar | 'heic' | 'avif' | 'video' | 'gif' | 'svg' | 'pdf' | 'bmp' | 'tiff' | 'dng' | 'kosong' | 'lain';

/** Masalah pada satu file. Pesannya untuk pengguna; file lain tetap diproses. */
export class GalatFile extends Error {}

export const latin = (b: Uint8Array, dari = 0, ke = b.length) => String.fromCharCode(...b.subarray(dari, ke));

/** DNG adalah TIFF dengan tag DNGVersion (0xC612) di direktori pertamanya. */
const adalahDng = (b: Uint8Array): boolean => {
  const le = b[0] === 0x49, v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const ifd = v.getUint32(4, le);
  if (ifd + 2 > b.length) return false;
  for (let i = 0, n = v.getUint16(ifd, le); i < n && ifd + 14 + i * 12 <= b.length; i++) if (v.getUint16(ifd + 2 + i * 12, le) === 0xc612) return true;
  return false;
};

export const kenali = (b: Uint8Array): Jenis => {
  if (!b.length) return 'kosong';
  const s = latin(b, 0, 64);
  if (s.startsWith('\xff\xd8\xff')) return 'jpg';
  if (s.startsWith('\x89PNG\r\n\x1a\n')) return 'png';
  if (s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP') return 'webp';
  if (s.slice(4, 8) === 'ftyp') {
    const merek = s.slice(8, 4 + Math.max(8, b[3]));
    if (/avi[fs]/.test(merek)) return 'avif';
    return /hei[cxms]|hev[cxms]|mif1|msf1/.test(merek) ? 'heic' : 'video';
  }
  if (s.startsWith('GIF8')) return 'gif';
  if (s.startsWith('%PDF-')) return 'pdf';
  if (s.startsWith('BM') && b.length > 9 && !b[6] && !b[7] && !b[8] && !b[9]) return 'bmp';
  if (s.startsWith('II*\0') || s.startsWith('MM\0*')) return adalahDng(b) ? 'dng' : 'tiff';
  if (/^(\xef\xbb\xbf)?\s*<(\?xml|!--|!DOCTYPE svg|svg)/i.test(s) && /<svg/i.test(latin(b, 0, 4096))) return 'svg';
  return 'lain';
};

const SIMPAN = 'Buka di aplikasi foto, lalu simpan sebagai JPG atau PNG.';
const TOLAK: Record<Exclude<Jenis, JenisGambar>, string> = {
  heic: 'Foto HEIC belum bisa dipakai. Di iPhone, pilih Pengaturan > Kamera > Format > Paling Kompatibel, atau simpan foto ini sebagai JPG.',
  avif: `Gambar AVIF belum bisa dipakai. ${SIMPAN}`,
  video: 'Video tidak bisa dipakai. Ambil tangkapan layarnya, lalu pilih gambar itu.',
  gif: `Gambar GIF belum bisa dipakai. ${SIMPAN}`,
  svg: 'Gambar SVG belum bisa dipakai. Ekspor dulu sebagai PNG dari aplikasi desainmu.',
  pdf: 'Ini file PDF, bukan gambar. Pilih file JPG atau PNG.',
  bmp: `Gambar BMP belum bisa dipakai. ${SIMPAN}`,
  tiff: `Gambar TIFF atau RAW belum bisa dipakai. ${SIMPAN}`,
  dng: 'Foto mentah DNG belum bisa dipakai. Ekspor dulu sebagai JPG dari aplikasi fotomu.',
  kosong: 'File ini kosong (0 byte). Salin ulang dari sumbernya.',
  lain: 'File ini bukan gambar yang dikenali. Pilih file lain.',
};
export const tolakan = (j: Jenis): string => TOLAK[j as keyof typeof TOLAK] ?? '';

export const TERPOTONG = 'File ini terpotong atau belum selesai disalin. Salin ulang dari sumbernya.';
export const RUSAK = 'File ini rusak dan tidak bisa dibaca. Coba salin ulang dari sumbernya.';
