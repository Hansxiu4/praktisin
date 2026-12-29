/* Isi nomor halaman dan watermark: murni, dipakai halaman dan Worker. */
export const FORMAT: [string, (n: number, akhir: number | string) => string][] = [
  ['angka', (n) => String(n)],
  ['strip', (n) => `- ${n} -`],
  ['hal', (n) => `Halaman ${n}`],
  ['garis', (n, a) => `${n} / ${a}`],
  ['dari', (n, a) => `Halaman ${n} dari ${a}`],
];
export type Posisi = `${'atas' | 'bawah'}-${'kiri' | 'tengah' | 'kanan'}`;
export type Ukuran = 'kecil' | 'sedang' | 'besar';
export const WARNA: [string, string][] = [['#111827', 'Hitam'], ['#64748B', 'Abu-abu'], ['#DC2626', 'Merah'], ['#1D4ED8', 'Biru']];
export interface OpsiNomor { posisi: Posisi; format: string; mulai: number; lewati: boolean; ukuran: Ukuran; warna: string }
export interface OpsiTanda { teks: string; letak: 'miring' | 'mendatar' | 'berulang'; ukuran: Ukuran; warna: string; /** 0 sampai 1 */ pekat: number }
/** Untuk watermark logo, `teks` diabaikan dan gambarnya dikirim terpisah. */
export interface OpsiCap { nomor: OpsiNomor | null; tanda: OpsiTanda | null }

export const MAKS_MULAI = 99999, MAKS_TANDA = 60;

/** Tulisan nomor untuk halaman ke-i (mulai 0) dari `jumlah`; kosong bila halaman pertama dilewati. */
export const tulisNomor = (i: number, jumlah: number, o: Pick<OpsiNomor, 'format' | 'mulai' | 'lewati'>): string => {
  const geser = o.lewati ? 1 : 0;
  return i < geser ? '' : FORMAT.find((f) => f[0] === o.format)![1](o.mulai + i - geser, o.mulai + jumlah - geser - 1);
};

/** Contoh di pilihan format: nomor pertama yang akan tertulis di PDF ini. `jumlah` 0 berarti PDF-nya belum dipilih. */
export const contohFormat = (jumlah: number, o: Pick<OpsiNomor, 'format' | 'mulai' | 'lewati'>): string =>
  FORMAT.find((f) => f[0] === o.format)![1](o.mulai, jumlah ? Math.max(o.mulai, o.mulai + jumlah - (o.lewati ? 2 : 1)) : 'total');

/** Huruf yang tidak ada di font bawaan PDF (WinAnsi). Kosong berarti semuanya bisa ditulis. */
export const hurufAsing = (s: string): string[] => [...new Set(s.match(/[^\x20-\x7e\xa1-\xac\xae-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/gu) ?? [])];
