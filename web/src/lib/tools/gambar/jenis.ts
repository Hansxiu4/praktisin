/* Mengenali jenis file dari isinya. Nama dan tipe yang dilaporkan browser tidak dipercaya. */

/** Byte milik satu ArrayBuffer biasa, sehingga bisa langsung menjadi bagian Blob. */
export type Byte = Uint8Array<ArrayBuffer>;
export type JenisGambar = 'jpg' | 'png' | 'webp';
export type Jenis = JenisGambar | 'heic' | 'avif' | 'video' | 'gif' | 'svg' | 'pdf' | 'bmp' | 'tiff' | 'dng' | 'raw' | 'kosong' | 'lain';

/** Jenis yang punya tool pengubahnya sendiri. */
export type Pindah = 'heic' | 'dng';

/** Masalah pada satu file. Pesannya untuk pengguna; file lain tetap diproses. `pindah`: file ini bisa dibuka di tool lain. */
export class GalatFile extends Error { constructor(pesan: string, readonly pindah?: Pindah) { super(pesan); } }

export const latin = (b: Uint8Array, dari = 0, ke = b.length) => String.fromCharCode(...b.subarray(dari, ke));

/** DNG adalah TIFF dengan tag DNGVersion (0xC612) di direktori pertamanya. RAW kamera lain menyebut merek alatnya dan menaruh
    data sensornya di direktori bawahan. */
const jenisTiff = (b: Uint8Array): 'dng' | 'raw' | 'tiff' => {
  const le = b[0] === 0x49, v = new DataView(b.buffer, b.byteOffset, b.byteLength), tag = new Set<number>();
  const ifd = v.getUint32(4, le);
  if (ifd + 2 <= b.length) for (let i = 0, n = v.getUint16(ifd, le); i < n && ifd + 14 + i * 12 <= b.length; i++) tag.add(v.getUint16(ifd + 2 + i * 12, le));
  return tag.has(0xc612) ? 'dng' : latin(b, 8, 10) === 'CR' || (tag.has(0x010f) && tag.has(0x014a)) ? 'raw' : 'tiff';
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
    if (merek.startsWith('crx ')) return 'raw'; // Canon CR3
    return /hei[cxms]|hev[cxms]|mif1|msf1/.test(merek) ? 'heic' : 'video';
  }
  if (s.startsWith('GIF8')) return 'gif';
  if (s.startsWith('%PDF-')) return 'pdf';
  if (s.startsWith('BM') && b.length > 9 && !b[6] && !b[7] && !b[8] && !b[9]) return 'bmp';
  if (s.startsWith('II*\0') || s.startsWith('MM\0*')) return jenisTiff(b);
  if (/^(FUJIFILMCCD-RAW|IIU\0|IIR[OS]|MMOR)/.test(s)) return 'raw';
  if (/^(\xef\xbb\xbf)?\s*<(\?xml|!--|!DOCTYPE svg|svg)/i.test(s) && /<svg/i.test(latin(b, 0, 4096))) return 'svg';
  return 'lain';
};

const SIMPAN = 'Buka di aplikasi foto, lalu simpan sebagai JPG atau PNG.';
const TOLAK: Record<Exclude<Jenis, JenisGambar>, string> = {
  heic: 'Foto HEIC perlu diubah dulu. Pakai HEIC ke JPG, lalu pilih hasilnya di sini.',
  avif: `Gambar AVIF belum bisa dipakai. ${SIMPAN}`,
  video: 'Video tidak bisa dipakai, termasuk video dari Live Photo. Pilih fotonya, atau ambil tangkapan layar dari videonya.',
  gif: `Gambar GIF belum bisa dipakai. ${SIMPAN}`,
  svg: 'Gambar SVG belum bisa dipakai. Ekspor dulu sebagai PNG dari aplikasi desainmu.',
  pdf: 'Ini file PDF, bukan gambar. Pilih file JPG atau PNG.',
  bmp: `Gambar BMP belum bisa dipakai. ${SIMPAN}`,
  tiff: `Gambar TIFF belum bisa dipakai. ${SIMPAN}`,
  raw: 'Foto RAW dari kamera ini belum bisa dipakai. Ubah dulu ke DNG dengan Adobe DNG Converter, atau ekspor sebagai JPG.',
  dng: 'Foto DNG perlu diolah dulu. Pakai DNG ke JPG, lalu pilih hasilnya di sini.',
  kosong: 'File ini kosong (0 byte). Salin ulang dari sumbernya.',
  lain: 'File ini bukan gambar yang dikenali. Pilih file lain.',
};
export const tolakan = (j: Jenis): string => TOLAK[j as keyof typeof TOLAK] ?? '';
export const tolak = (j: Jenis): GalatFile => new GalatFile(tolakan(j), j === 'heic' || j === 'dng' ? j : undefined);

export const TERPOTONG = 'File ini terpotong atau belum selesai disalin. Salin ulang dari sumbernya.';
export const RUSAK = 'File ini rusak dan tidak bisa dibaca. Coba salin ulang dari sumbernya.';
