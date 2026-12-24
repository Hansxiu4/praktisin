/* Menulis hasil bacaAngka: terbilang (memakai terbilang() milik kuitansi apa adanya) dan angka berformat Rupiah. */
import { capFirst, terbilang } from '@/lib/engine/format';
import type { Angka } from './baca';

export type Gaya = 'awal' | 'besar' | 'kecil';
export interface Pilihan { rupiah: boolean; gaya: Gaya }
type Nilai = Omit<Angka, 'jenis'>;

/** Dengan sen, kata "rupiah" selalu ditulis: tanpa itu "lima puluh lima puluh sen" bisa salah dibaca. */
export const tulisTerbilang = ({ rupiah, sen }: Nilai, o: Pilihan): string => {
  const s = terbilang(rupiah) + (o.rupiah || sen ? ' rupiah' : '') + (sen ? ` ${terbilang(sen)} sen` : '');
  return o.gaya === 'besar' ? s.toUpperCase() : o.gaya === 'awal' ? capFirst(s) : s;
};

export const tulisAngka = ({ rupiah, sen }: Nilai): string =>
  'Rp' + String(rupiah).replace(/\B(?=(\d{3})+$)/g, '.') + (sen ? ',' + String(sen).padStart(2, '0') : '');
