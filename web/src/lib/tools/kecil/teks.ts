/* Pilihan Kompres PDF; ringan, dimuat halaman. */
export type MutuPdf = 'tinggi' | 'seimbang' | 'kecil';
export const MUTU: Record<MutuPdf, { nama: string; dpi: number; q: number; ket: string }> = {
  tinggi: { nama: 'Tinggi', dpi: 200, q: 0.85, ket: 'Gambar sampai 200 dpi' },
  seimbang: { nama: 'Seimbang', dpi: 150, q: 0.75, ket: 'Gambar sampai 150 dpi' },
  kecil: { nama: 'Kecil', dpi: 100, q: 0.6, ket: 'Gambar sampai 100 dpi' },
};
export interface HasilKecil {
  /** null: tidak ada yang bisa dikecilkan, jadi file aslinya tetap dipakai */
  blob: Blob | null;
  halaman: number; sebelum: number;
  /** gambar yang diganti, dan semua gambar di dalam PDF */
  diganti: number; gambar: number;
  /** gambar yang jenisnya bisa dikompres ulang, walau hasilnya belum tentu lebih kecil */
  bisa: number;
}
