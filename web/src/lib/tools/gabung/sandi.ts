/* Memeriksa sandi PDF tanpa membuka seluruh file, dan membedakan sandi pemilik dari sandi pembuka. Pustaka PDF menerima
   keduanya tanpa memberi tahu yang mana, padahal batasan dari pemilik hanya gugur dengan sandi pemilik.
   Sandi tidak pernah dicatat atau disimpan di sini. */
import type { PDFDict, PDFHexString, PDFString } from '@cantoo/pdf-lib';
import { GalatFile, type Byte } from '../gambar/jenis';

type Lib = typeof import('@cantoo/pdf-lib');
type Teks = PDFString | PDFHexString;

export const DIBATASI = 'PDF ini dibatasi pemiliknya, jadi tidak bisa digabung di sini. Minta versi tanpa batasan dari pemilik filenya.';
const ASING = 'Cara penguncian PDF ini belum didukung. Buka di aplikasi asalnya, lalu simpan tanpa sandi.';

const S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32));
/** MD5, dipakai format sandi PDF lama dan tidak tersedia di Web Crypto. */
export const md5 = (b: Uint8Array): Byte => {
  const n = (b.length + 72) >> 6 << 6, p = new Uint8Array(n), v = new DataView(p.buffer), H = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];
  p.set(b);
  p[b.length] = 0x80;
  v.setUint32(n - 8, b.length * 8, true);
  for (let o = 0; o < n; o += 64) {
    let [x, y, z, w] = H;
    for (let i = 0; i < 64; i++) {
      const r = i >> 4, f = r === 0 ? (y & z) | (~y & w) : r === 1 ? (w & y) | (~w & z) : r === 2 ? y ^ z ^ w : z ^ (y | ~w);
      const g = [i, 5 * i + 1, 3 * i + 5, 7 * i][r] % 16, a = (x + f + K[i] + v.getUint32(o + g * 4, true)) | 0, s = S[r * 4 + i % 4];
      [x, w, z, y] = [w, z, y, (y + (a << s | a >>> (32 - s))) | 0];
    }
    [x, y, z, w].forEach((q, i) => { H[i] = (H[i] + q) | 0; });
  }
  const d = new Uint8Array(16), dv = new DataView(d.buffer);
  H.forEach((q, i) => dv.setInt32(i * 4, q, true));
  return d;
};
const rc4 = (kunci: Uint8Array, d: Uint8Array): Byte => {
  const s = Uint8Array.from({ length: 256 }, (_, i) => i), h = new Uint8Array(d.length);
  for (let i = 0, j = 0; i < 256; i++) { j = (j + s[i] + kunci[i % kunci.length]) & 255; [s[i], s[j]] = [s[j], s[i]]; }
  for (let k = 0, i = 0, j = 0; k < d.length; k++) { i = (i + 1) & 255; j = (j + s[i]) & 255; [s[i], s[j]] = [s[j], s[i]]; h[k] = d[k] ^ s[(s[i] + s[j]) & 255]; }
  return h;
};
const BANTAL = [0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41, 0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08, 0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80, 0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a];

/** Sandi pembuka yang tersimpan di /O bila `sandi` adalah sandi pemilik (algoritme 7 di spesifikasi PDF, revisi 2 sampai 4). */
const dariPemilik = (sandi: string, O: Uint8Array, R: number, panjang: number): string => {
  let k = md5(Uint8Array.from([...Array.from(sandi, (c) => c.charCodeAt(0) & 255), ...BANTAL].slice(0, 32)));
  if (R >= 3) for (let i = 0; i < 50; i++) k = md5(k.subarray(0, panjang));
  k = k.subarray(0, panjang) as Byte;
  let u = O.subarray(0, 32);
  for (let i = R >= 3 ? 19 : 0; i >= 0; i--) u = rc4(k.map((x) => x ^ i), u);
  return String.fromCharCode(...u);
};

const hex = (b: Uint8Array) => '<' + Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('') + '>';

export type HasilSandi = 'cocok' | 'salah';
/** Cocokkan sandi dengan kamus /Encrypt. Melempar bila sandinya cocok tetapi pemilik membatasi pemakaian PDF. */
export const cocokkan = async (L: Lib, enc: PDFDict, id: Uint8Array, sandi: string): Promise<HasilSandi> => {
  const N = (k: string) => enc.lookupMaybe(L.PDFName.of(k), L.PDFNumber)?.asNumber();
  const O = (enc.lookup(L.PDFName.of('O')) as Teks | undefined)?.asBytes(), R = N('R'), V = N('V'), P = N('P');
  if (!O || R === undefined || V === undefined || P === undefined) throw new GalatFile(ASING);
  /** PDF kosong dengan kunci yang sama: sandi diuji oleh pustaka tanpa membaca file aslinya. */
  const coba = async (s: string, o = O): Promise<boolean> => {
    const isi = enc.entries().map(([k, v]) => `${k} ${k === L.PDFName.of('O') ? hex(o) : v instanceof L.PDFRef ? enc.context.lookup(v) : v}`).join(' ');
    const mini = `%PDF-1.7\n1 0 obj\n<</Type/Catalog/Pages 2 0 R>>\nendobj\n2 0 obj\n<</Type/Pages/Kids[]/Count 0>>\nendobj\n3 0 obj\n<<${isi}>>\nendobj\ntrailer\n<</Root 1 0 R/Encrypt 3 0 R/ID[${hex(id)}${hex(id)}]>>\nstartxref\n0\n%%EOF`;
    try {
      await L.PDFDocument.load(Uint8Array.from(mini, (c) => c.charCodeAt(0)), { password: s, updateMetadata: false });
      return true;
    } catch (e) {
      if (/password/i.test((e as Error).message)) return false;
      throw new GalatFile(ASING);
    }
  };
  if (!(await coba(sandi))) return 'salah';

  // cetak, ubah, salin, beri catatan, isi formulir, susun, dan cetak tajam; hasil gabungan akan membolehkan semuanya
  const izin = R >= 3 ? 0b110100111100 : 0b111100;
  if ((P & izin) === izin) return 'cocok';
  let pemilik = false;
  if (sandi && V < 5) pemilik = await coba(dariPemilik(sandi, O, R, R === 2 ? 5 : (N('Length') ?? (V === 4 ? 128 : 40)) >> 3));
  // revisi 5 dan 6: sandi pembuka tidak bergantung pada /O, jadi yang gagal saat /O diubah pasti sandi pemilik
  else if (sandi) pemilik = !(await coba(sandi, O.map((x, i) => (i < 32 ? x ^ 255 : x))));
  if (!pemilik) throw new GalatFile(DIBATASI);
  return 'cocok';
};
