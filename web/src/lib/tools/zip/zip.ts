/* Membuat dan membuka ZIP di Worker. Daftar isinya dibaca sendiri dari direktori pusat, dan setiap file dibuka sedikit demi sedikit
   dengan batas ukuran yang tercatat, sehingga bom ZIP berhenti sebelum memenuhi memori. */
import { crcLanjut } from '@/lib/export/bytes';
import { GalatFile, kenali, latin, type Byte } from '../gambar/jenis';
import { ukuranFile } from '../gambar/nama';
import { bersihJalur } from './nama';

const MB = 1024 ** 2;
export const BATAS_ISI = { jumlah: 10000, satu: 500 * MB, total: 2048 * MB, /** hasil dibagi ukuran ZIP */ kali: 300 };
export interface Entri { nama: string; berubah: boolean; ukuran: number; kecil: number; padat: boolean; di: number; crc: number }

const RUSAK = 'ZIP ini rusak atau terpotong. Unduh ulang filenya, lalu coba lagi.';
const BOM = 'ZIP ini ditolak karena isinya membengkak tidak wajar saat dibuka (bom ZIP). Jangan membukanya di aplikasi lain.';
const CP437 = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\u00a0';

const teksNama = (b: Uint8Array): string => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b);
  } catch {
    return Array.from(b, (c) => (c < 128 ? String.fromCharCode(c) : CP437[c - 128])).join('');
  }
};
const baca = async (f: Blob, a: number, z: number) => { const b = new Uint8Array(await f.slice(a, z).arrayBuffer()); return { b, v: new DataView(b.buffer) }; };

/** Tolak yang bukan ZIP, dengan penjelasan untuk arsip lain. */
export const jenisZip = (b: Uint8Array): void => {
  if (!b.length) throw new GalatFile('File ini kosong (0 byte). Unduh atau salin ulang filenya.');
  const a = latin(b, 0, 8);
  if (a.startsWith('Rar!')) throw new GalatFile('Ini file RAR, bukan ZIP. Format RAR milik perusahaan lain dan belum bisa dibuka di sini. Minta pengirimnya memakai ZIP, atau buka dengan aplikasi RAR.');
  if (a.startsWith('7z\xbc\xaf')) throw new GalatFile('Ini file 7z, bukan ZIP. Buka dengan aplikasi 7-Zip, atau minta versi ZIP.');
  if (a.startsWith('\x1f\x8b') || latin(b, 257, 262) === 'ustar') throw new GalatFile('Ini file TAR atau GZ, bukan ZIP. Minta versi ZIP dari pengirimnya.');
  if (!a.startsWith('PK')) throw new GalatFile('File ini bukan ZIP.');
};

export const bukaZip = async (f: Blob): Promise<Entri[]> => {
  jenisZip((await baca(f, 0, 512)).b);
  const mulai = Math.max(0, f.size - 65557), { b, v } = await baca(f, mulai, f.size);
  let e = b.length - 22;
  while (e >= 0 && !(v.getUint32(e, true) === 0x06054b50 && e + 22 + v.getUint16(e + 20, true) === b.length)) e--;
  if (e < 0) throw new GalatFile(RUSAK);
  const jumlah = v.getUint16(e + 10, true), besar = v.getUint32(e + 12, true), letak = v.getUint32(e + 16, true), akhir = mulai + e;
  if (jumlah === 0xffff || besar === 0xffffffff || letak === 0xffffffff) throw new GalatFile('ZIP ini memakai format untuk arsip sangat besar (ZIP64), yang belum bisa dibuka di sini.');
  if (v.getUint16(e + 4, true) || v.getUint16(e + 8, true) !== jumlah) throw new GalatFile('ZIP ini terbagi menjadi beberapa file. Satukan dulu dengan aplikasi yang membuatnya.');
  if (!jumlah) throw new GalatFile('ZIP ini tidak berisi file.');
  if (jumlah > BATAS_ISI.jumlah) throw new GalatFile(`ZIP ini berisi lebih dari ${BATAS_ISI.jumlah.toLocaleString('id-ID')} file, terlalu banyak untuk dibuka di sini.`);
  // sebagian ZIP diawali data lain, mis. pembuka otomatis; semua letaknya bergeser sejauh itu
  const geser = akhir - besar - letak;
  if (geser < 0) throw new GalatFile(RUSAK);
  const { b: d, v: w } = await baca(f, letak + geser, akhir), L: Entri[] = [], rentang: [number, number][] = [];
  let p = 0, total = 0;
  for (let i = 0; i < jumlah; i++) {
    if (p + 46 > d.length || w.getUint32(p, true) !== 0x02014b50) throw new GalatFile(RUSAK);
    const tanda = w.getUint16(p + 8, true), cara = w.getUint16(p + 10, true), crc = w.getUint32(p + 16, true), kecil = w.getUint32(p + 20, true), ukuran = w.getUint32(p + 24, true), n = w.getUint16(p + 28, true), di = w.getUint32(p + 42, true) + geser;
    const asli = teksNama(d.subarray(p + 46, p + 46 + n)), nama = bersihJalur(asli);
    if (kecil === 0xffffffff || ukuran === 0xffffffff) throw new GalatFile('ZIP ini memakai format untuk arsip sangat besar (ZIP64), yang belum bisa dibuka di sini.');
    p += 46 + n + w.getUint16(p + 30, true) + w.getUint16(p + 32, true);
    if (p > d.length || di + 30 + kecil > akhir) throw new GalatFile(RUSAK);
    rentang.push([di, di + 30 + kecil]);
    total += ukuran;
    if (/[\\/]$/.test(asli)) continue; // folder
    if (tanda & 1 || cara === 99) throw new GalatFile('ZIP ini memakai sandi. Membuka ZIP bersandi belum didukung; buka dengan aplikasi bawaan komputermu, atau minta versi tanpa sandi.');
    if (cara !== 0 && cara !== 8) throw new GalatFile('ZIP ini memakai cara kompresi yang belum didukung. Minta versi ZIP biasa dari pengirimnya.');
    L.push({ nama, berubah: nama !== asli.replace(/\\/g, '/'), ukuran, kecil, padat: cara === 8, di, crc });
  }
  // bom yang rapat memakai satu data untuk banyak file
  rentang.sort((x, y) => x[0] - y[0]);
  if (rentang.some((r, i) => i && r[0] < rentang[i - 1][1])) throw new GalatFile(BOM);
  if (total > 50 * MB && total / f.size > BATAS_ISI.kali) throw new GalatFile(BOM);
  if (total > BATAS_ISI.total) throw new GalatFile(`Isi ZIP ini ${ukuranFile(total)} setelah dibuka, melebihi batas 2 GB.`);
  if (!L.length) throw new GalatFile('ZIP ini hanya berisi folder kosong.');
  return L;
};

const POTONG = MB, SUAP = 65536;
/** Satu file dari dalam ZIP. Ukuran dan sidik CRC-nya dicocokkan sebelum diserahkan. */
export const ambilZip = async (f: Blob, x: Entri): Promise<Blob> => {
  if (x.ukuran > BATAS_ISI.satu) throw new GalatFile(`File ini ${ukuranFile(x.ukuran)}, melebihi batas 500 MB per file.`);
  const { v } = await baca(f, x.di, x.di + 30);
  if (v.byteLength < 30 || v.getUint32(0, true) !== 0x04034b50) throw new GalatFile(RUSAK);
  const dari = x.di + 30 + v.getUint16(26, true) + v.getUint16(28, true), sampai = dari + x.kecil, bagian: Blob[] = [];
  if (sampai > f.size) throw new GalatFile(RUSAK);
  let n = 0, crc = 0xffffffff;
  const terima = (d: Uint8Array) => {
    n += d.length;
    if (n > x.ukuran) throw new GalatFile(BOM);
    crc = crcLanjut(d, crc);
    if (d.length) bagian.push(new Blob([d as Byte]));
  };
  const { Inflate } = await import('fflate'), I = x.padat ? new Inflate(terima) : null;
  for (let p = dari; p < sampai || (I && p === dari); p += POTONG) {
    const { b } = await baca(f, p, Math.min(sampai, p + POTONG));
    if (!I) { terima(b); continue; }
    try {
      // potongan kecil: 64 KB padat paling banyak menjadi 66 MB, jadi bom berhenti sebelum memenuhi memori
      for (let q = 0; q === 0 || q < b.length; q += SUAP) I.push(b.subarray(q, q + SUAP), p + POTONG >= sampai && q + SUAP >= b.length);
    } catch (e) {
      throw e instanceof GalatFile ? e : new GalatFile(RUSAK);
    }
  }
  if (n !== x.ukuran || (crc ^ 0xffffffff) >>> 0 !== x.crc) throw new GalatFile('Isi file ini rusak: tidak cocok dengan catatan di ZIP-nya, jadi tidak diserahkan.');
  return new Blob(bagian, { type: 'application/octet-stream' });
};

/** Sudah padat: dikompres lagi hanya membuang waktu. */
const sudahPadat = (b: Uint8Array) => ['jpg', 'png', 'webp', 'heic'].includes(kenali(b)) || /^(PK|Rar!|7z\xbc|\x1f\x8b|ID3)/.test(latin(b, 0, 4)) || latin(b, 4, 8) === 'ftyp' || latin(b, 0, 4) === '\x1aE\xdf\xa3';

export interface FileZip { name: string; file: Blob; waktu?: number }
export const buatZip = async (files: FileZip[], maju?: (i: number, nama: string) => void): Promise<{ blob: Blob; jumlah: number; asal: number }> => {
  const { Zip, ZipDeflate, ZipPassThrough } = await import('fflate'), bagian: Blob[] = [], dipakai = new Set<string>();
  let salah: Error | null = null, asal = 0;
  const z = new Zip((e, d) => { if (e) salah = e; else if (d.length) bagian.push(new Blob([d as Byte])); });
  for (const [i, x] of files.entries()) {
    maju?.(i, x.name);
    const bersih = bersihJalur(x.name).replace(/\//g, '-'), [, dasar, ext] = bersih.match(/^(.*?)(\.[^.]{1,10})?$/)!;
    let nama = bersih;
    for (let k = 2; dipakai.has(nama.toLowerCase()); k++) nama = `${dasar} (${k})${ext ?? ''}`;
    dipakai.add(nama.toLowerCase());
    const { b: awal } = await baca(x.file, 0, 64).catch(() => { throw new GalatFile(`${x.name} tidak bisa dibaca. Mungkin sudah dipindah atau dihapus; pilih ulang.`); });
    const isi = sudahPadat(awal) ? new ZipPassThrough(nama) : new ZipDeflate(nama, { level: 6 }), t = new Date(x.waktu ?? Date.now());
    isi.mtime = t.getFullYear() >= 1980 && t.getFullYear() < 2100 ? t : new Date();
    z.add(isi);
    for (let p = 0; p === 0 || p < x.file.size; p += 4 * MB) {
      isi.push((await baca(x.file, p, p + 4 * MB)).b, p + 4 * MB >= x.file.size);
      maju?.(i, x.name);
    }
    asal += x.file.size;
  }
  z.end();
  if (salah) throw salah;
  const blob = new Blob(bagian, { type: 'application/zip' }), cek = await bukaZip(blob).catch(() => []);
  if (cek.length !== files.length || cek.reduce((s, x) => s + x.ukuran, 0) !== asal) throw new GalatFile('ZIP-nya tidak lengkap, jadi tidak disimpan. Coba lagi dengan lebih sedikit file.');
  return { blob, jumlah: files.length, asal };
};
