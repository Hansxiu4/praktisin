/* Aturan sandi baru untuk Kunci PDF. Hanya huruf, angka, dan tanda baca biasa: huruf lain ditulis berbeda oleh tiap aplikasi PDF. */
export const MIN_SANDI = 8;
export const masalahSandi = (a: string, b: string): string => {
  if (!a) return '';
  if (/[^\x20-\x7e]/.test(a)) return 'Pakai huruf, angka, dan tanda baca biasa saja, supaya sandinya terbaca sama di semua aplikasi.';
  if (a !== a.trim()) return 'Hapus spasi di awal atau akhir sandi.';
  if (a.length < MIN_SANDI) return `Minimal ${MIN_SANDI} karakter. Makin panjang makin sulit ditebak.`;
  if (a.length > 100) return 'Maksimal 100 karakter.';
  return b && a !== b ? 'Kedua sandi belum sama.' : '';
};
