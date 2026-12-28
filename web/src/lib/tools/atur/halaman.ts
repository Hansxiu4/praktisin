/* Susunan halaman Atur PDF: semua fungsinya murni dan mengembalikan daftar baru. */
import { bacaRentang } from '../gabung/halaman';

/** `n`: nomor halaman di file asal mulai dari 0. `putar`: tambahan putaran searah jarum jam. */
export interface Hal { n: number; putar: number }

export const awal = (jumlah: number): Hal[] => Array.from({ length: jumlah }, (_, n) => ({ n, putar: 0 }));
/** `pilih` di semua fungsi ini berisi nomor halaman asal, bukan letaknya, supaya tetap benar sesudah diurutkan. */
export const putarHal = (L: Hal[], pilih: ReadonlySet<number>, derajat: 90 | 270): Hal[] => L.map((h) => (pilih.has(h.n) ? { ...h, putar: (h.putar + derajat) % 360 } : h));
export const hapusHal = (L: Hal[], pilih: ReadonlySet<number>): Hal[] => L.filter((h) => !pilih.has(h.n));
/** Pindahkan halaman terpilih ke depan halaman yang sekarang di letak `ke` (0 sampai panjang daftar). */
export const pindahHal = (L: Hal[], pilih: ReadonlySet<number>, ke: number): Hal[] => {
  const bawa = L.filter((h) => pilih.has(h.n)), depan = L.slice(0, ke).filter((h) => !pilih.has(h.n)), sisa = L.slice(ke).filter((h) => !pilih.has(h.n));
  return [...depan, ...bawa, ...sisa];
};

/* ---------- Urungkan dan Ulangi ---------- */
export interface Riwayat<T> { lalu: T[]; kini: T; nanti: T[] }
const MAKS = 100;
export const mulai = <T>(kini: T): Riwayat<T> => ({ lalu: [], kini, nanti: [] });
export const riwayat = {
  ubah: <T>(R: Riwayat<T>, kini: T): Riwayat<T> => ({ lalu: [...R.lalu, R.kini].slice(-MAKS), kini, nanti: [] }),
  urung: <T>(R: Riwayat<T>): Riwayat<T> => (R.lalu.length ? { lalu: R.lalu.slice(0, -1), kini: R.lalu[R.lalu.length - 1], nanti: [R.kini, ...R.nanti] } : R),
  ulang: <T>(R: Riwayat<T>): Riwayat<T> => (R.nanti.length ? { lalu: [...R.lalu, R.kini], kini: R.nanti[0], nanti: R.nanti.slice(1) } : R),
};

/* ---------- pembagian menjadi beberapa file ---------- */
export const bagiTiap = (L: Hal[], n: number): Hal[][] => Array.from({ length: Math.ceil(L.length / n) }, (_, i) => L.slice(i * n, i * n + n));
export const bagiSatuan = (L: Hal[]): Hal[][] => L.map((h) => [h]);
/** "1-3, 5": tiap bagian yang dipisah koma menjadi satu file. Nomornya menurut susunan sekarang. */
export const bagiRentang = (L: Hal[], teks: string): { bagian: Hal[][]; galat: string } => {
  if (!teks.trim()) return { bagian: [], galat: 'Tulis halamannya, mis. 1-3, 4-6. Tiap bagian menjadi satu PDF.' };
  const { galat } = bacaRentang(teks, L.length);
  if (galat) return { bagian: [], galat };
  return { galat: '', bagian: teks.trim().replace(/,$/, '').split(',').map((s) => bacaRentang(s, L.length).halaman.map((i) => L[i])) };
};

/** Nomor halaman asal untuk nama file, mis. "1-3" atau "5,2". */
export const sebutHalaman = (L: Hal[]): string => {
  const R: [number, number][] = [];
  for (const { n } of L) { const a = R[R.length - 1]; if (a && a[1] + 1 === n) a[1] = n; else R.push([n, n]); }
  const s = R.map(([a, b]) => (a === b ? a + 1 : `${a + 1}-${b + 1}`)).join(',');
  return s.length > 40 ? s.slice(0, 37).replace(/[,-]?\d*$/, '') + '...' : s;
};
