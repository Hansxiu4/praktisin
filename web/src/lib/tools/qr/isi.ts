/* Isi QR untuk tiap jenis, dan batas panjangnya. Batas dihitung dalam byte UTF-8 karena itulah yang menentukan kepadatan QR:
   lewat batas ini sebagian kamera mulai gagal memindai (docs/AUDIT-TOOLS.md 5.1). */

export type Jenis = 'link' | 'teks' | 'whatsapp' | 'wifi';

/* ---------- link ---------- */

export type BacaanLink =
  | { jenis: 'kosong' }
  | { jenis: 'link'; url: string }
  /** tanpa awalan: https:// ditawarkan, dipakai setelah pengguna setuju */
  | { jenis: 'tanya'; url: string }
  | { jenis: 'galat'; pesan: string; contoh: string };

const galat = (pesan: string, contoh = 'Contoh: https://tokoku.com.'): BacaanLink => ({ jenis: 'galat', pesan, contoh });

/** Alamat lengkap dengan domain atau IP yang ditulis utuh ("1500" oleh URL dibaca sebagai alamat IP). */
const alamat = (s: string): string | null => {
  if (!URL.canParse(s)) return null;
  const h = new URL(s).hostname, asli = s.replace(/^[^/]*\/\//, '').split(/[/?#]/)[0];
  if (/^[\d.]+$/.test(h) ? !asli.includes(h) : !/[^.]\.[^.]{2,}\.?$/.test(h)) return null;
  // huruf di luar ASCII dikodekan agar dibuka sama di semua pemindai
  return /^[\x21-\x7e]+$/.test(s) ? s : new URL(s).href;
};

export const bacaLink = (teks: string): BacaanLink => {
  const s = teks.trim();
  if (!s) return { jenis: 'kosong' };
  if (/\s/.test(s)) return galat('Link tidak boleh memuat spasi. Isi satu link saja.');
  if (/^https?:\/\//i.test(s)) {
    const url = alamat(s);
    return url ? { jenis: 'link', url } : galat('Alamat link belum lengkap.');
  }
  // titik dua yang diikuti angka adalah nomor port, bukan awalan lain
  if (/^[a-z][a-z\d+.-]*:(?!\d)/i.test(s)) return galat('Hanya link http:// dan https:// yang bisa dipakai.');
  const url = alamat('https://' + s.replace(/^\/+/, ''));
  return url ? { jenis: 'tanya', url } : galat('Ini belum berbentuk link.');
};

/* ---------- WiFi ---------- */

export type Keamanan = 'WPA' | 'WEP' | 'nopass';
export interface Wifi { ssid: string; sandi: string; aman: Keamanan; sembunyi: boolean }
export type BacaanWifi =
  | { jenis: 'kosong' }
  | { jenis: 'wifi'; isi: string }
  | { jenis: 'galat'; kolom: 'ssid' | 'sandi'; pesan: string };

export const byteUtf8 = (s: string) => new TextEncoder().encode(s).length;
const lolos = (s: string) => s.replace(/[\\;,:"]/g, '\\$&');

const masalahSandi = (s: string, aman: Keamanan): string | null => {
  if (aman === 'WEP') return /^(?:.{5}|.{13}|[\da-f]{10}|[\da-f]{26})$/i.test(s) ? null : 'Sandi WEP terdiri dari 5 atau 13 karakter, atau 10 atau 26 digit heksadesimal.';
  const n = byteUtf8(s);
  return (n >= 8 && n <= 63) || /^[\da-f]{64}$/i.test(s) ? null : 'Sandi WPA terdiri dari 8 sampai 63 karakter.';
};

/** Nama dan sandi dipakai apa adanya, termasuk spasi di tepinya. */
export const isiWifi = ({ ssid, sandi, aman, sembunyi }: Wifi): BacaanWifi => {
  const terbuka = aman === 'nopass';
  if (!ssid) return sandi && !terbuka ? { jenis: 'galat', kolom: 'ssid', pesan: 'Isi nama jaringannya juga.' } : { jenis: 'kosong' };
  if (byteUtf8(ssid) > 32) return { jenis: 'galat', kolom: 'ssid', pesan: 'Nama jaringan terlalu panjang. Batas WiFi adalah 32 huruf, dan emoji memakan lebih banyak.' };
  if (!terbuka) {
    if (!sandi) return { jenis: 'kosong' };
    const m = masalahSandi(sandi, aman);
    if (m) return { jenis: 'galat', kolom: 'sandi', pesan: m };
  }
  return { jenis: 'wifi', isi: `WIFI:T:${aman};S:${lolos(ssid)};${terbuka ? '' : `P:${lolos(sandi)};`}${sembunyi ? 'H:true;' : ''};` };
};

/* ---------- batas ---------- */

/** Tanpa logo koreksi galat M; dengan logo koreksi H, sehingga ruangnya lebih sedikit. */
export const MAKS_BYTE = { polos: 300, logo: 100 };

const RINGKAS: Record<Jenis, string> = {
  link: 'Pakai alamat halaman yang lebih pendek, atau hapus bagian setelah tanda tanya bila halamannya tetap terbuka.',
  teks: 'Ringkas teksnya, atau taruh teks lengkap di halaman web lalu buat QR dari link-nya.',
  whatsapp: 'Ringkas pesan pembukanya. Spasi, baris baru, dan emoji memakan tempat lebih banyak di dalam link.',
  wifi: 'Pakai nama jaringan atau sandi yang lebih pendek.',
};

export interface TerlaluPanjang { byte: number; maks: number; saran: string }
export const periksaPanjang = (jenis: Jenis, isi: string, logo: boolean): TerlaluPanjang | null => {
  const byte = byteUtf8(isi), maks = logo ? MAKS_BYTE.logo : MAKS_BYTE.polos;
  if (byte <= maks) return null;
  return { byte, maks, saran: (logo && byte <= MAKS_BYTE.polos ? 'Hapus logo agar muat. ' : '') + RINGKAS[jenis] };
};
