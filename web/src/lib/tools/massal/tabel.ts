/* Tabel nama untuk Sertifikat Massal: bentuk data dan tebakan kolom. Ringan, dimuat halaman. */
export const MAKS_BARIS = 500;
export interface Tabel {
  /** semua baris yang ada isinya, termasuk judul kolom */
  sel: string[][];
  /** nomor baris di sumbernya, mulai 1 */
  no: number[];
  /** baris pertama tampaknya judul kolom */
  judul: boolean;
  /** baris CSV dengan sel lebih banyak daripada baris pertama (indeks di `sel`) */
  lebih: number[];
}
export interface InfoTabel extends Tabel { catatan: string[] }
/** Indeks kolom, atau -1 bila tidak dipakai. `nomor` juga bisa urut otomatis (-2) atau tanpa nomor (-3). */
export interface Peta { nama: number; nomor: number; sebagai: number; ket: number }
export const URUT = -2, TANPA = -3, EDITOR = -1;
export const PETA_KOSONG: Peta = { nama: 0, nomor: URUT, sebagai: EDITOR, ket: EDITOR };

const polos = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const NAMA = /^(nama|name|full name)( (lengkap|peserta|penerima|siswa|mahasiswa|karyawan|guru|anggota|pemenang).*)?$/, NOMOR = /^(nomor|no|nomer|number) (sertifikat|piagam|surat|certificate)$|^nomor$/;
const SEBAGAI = /^(diberikan )?sebagai$|^(peran|predikat|juara|posisi|role)$/, KET = /^(keterangan|deskripsi|uraian)( .*)?$/;
const LAIN = /^(no|nim|nis|nisn|nik|kelas|instansi|sekolah|email|e mail|telepon|no hp|no wa|alamat|tanggal|jabatan|penerima|peserta)$/;

/** Baris judul: ada sel yang persis nama kolom umum. */
export const adaJudul = (b: string[] = []): boolean => b.some((s) => [NAMA, NOMOR, SEBAGAI, KET].some((r) => r.test(polos(s)))) || b.filter((s) => LAIN.test(polos(s))).length > 1;

export const terkaPeta = (t: Tabel): Peta => {
  const j = t.judul ? t.sel[0].map(polos) : [], cari = (r: RegExp) => j.findIndex((s) => r.test(s)), isi = t.sel.slice(t.judul ? 1 : 0);
  let nama = cari(NAMA);
  if (nama < 0) nama = cari(/^(penerima|peserta)$/);
  // tanpa judul: kolom pertama yang isinya kebanyakan huruf
  if (nama < 0) nama = Math.max(0, (t.sel[0] ?? []).findIndex((_, k) => isi.filter((b) => /^[^\d@]*\p{L}[^\d@]*$/u.test(b[k] ?? '')).length > isi.length / 2));
  const nomor = cari(NOMOR);
  return { nama, nomor: nomor < 0 ? URUT : nomor, sebagai: cari(SEBAGAI), ket: cari(KET) };
};
