/* Angka, uang, tanggal, dan terbilang. Port langsung dari prototipe agar hasilnya identik. */

export type CurrencyCode = 'IDR' | 'USD' | 'SGD' | 'MYR' | 'EUR';

/** [simbol, jumlah desimal, nama] */
export const CUR: Record<CurrencyCode, [string, number, string]> = {
  IDR: ['Rp', 0, 'Rupiah Indonesia'],
  USD: ['US$', 2, 'Dolar Amerika Serikat'],
  SGD: ['S$', 2, 'Dolar Singapura'],
  MYR: ['RM', 2, 'Ringgit Malaysia'],
  EUR: ['€', 2, 'Euro'],
};

export const curInfo = (cur?: string): [string, number, string] =>
  CUR[(cur as CurrencyCode) in CUR ? (cur as CurrencyCode) : 'IDR'];

/** Format angka gaya Indonesia: titik ribuan, koma desimal. */
export const num = (n: number, dec = 0): string => {
  const s = Math.abs(n).toFixed(dec).split('.');
  s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return s.join(',');
};

export const money = (n: unknown, cur: string = 'IDR'): string => {
  const [s, d] = curInfo(cur);
  const v = +(n as number) || 0;
  return (Math.round(v * 100) < 0 ? '-' : '') + s + num(v, d);
};

export const qty = (n: unknown): string => {
  const v = +(n as number) || 0;
  return Number.isInteger(v) ? num(v) : String(+v.toFixed(3)).replace('.', ',');
};

export const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export const date = (s?: string | null): string => {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || '');
  return m ? `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}` : '';
};

export const today = (add = 0): string => {
  const d = new Date();
  d.setDate(d.getDate() + add);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const S = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
const t = (x: number): string =>
  x < 12 ? S[x]
    : x < 20 ? S[x - 10] + ' belas'
      : x < 100 ? S[(x / 10) | 0] + ' puluh ' + S[x % 10]
        : x < 200 ? 'seratus ' + t(x - 100)
          : S[(x / 100) | 0] + ' ratus ' + t(x % 100);

/** Terbilang bahasa Indonesia untuk bilangan bulat (nilai pecahan dibulatkan ke bawah). */
export const terbilang = (input: unknown): string => {
  let n = Math.floor(Math.abs(+(input as number) || 0));
  if (!n) return 'nol';
  if (n >= 1e15) return 'nominal terlalu besar';
  let o = '';
  for (const [v, l] of [[1e12, 'triliun'], [1e9, 'miliar'], [1e6, 'juta'], [1e3, 'ribu']] as const) {
    const q = Math.floor(n / v);
    if (q) {
      o += v === 1e3 && q === 1 ? 'seribu ' : t(q) + ' ' + l + ' ';
      n %= v;
    }
  }
  return (o + t(n)).replace(/\s+/g, ' ').trim();
};

/** Huruf pertama kapital, dipakai untuk terbilang di kuitansi. */
export const capFirst = (s: string): string => s.replace(/^./, (c) => c.toUpperCase());
