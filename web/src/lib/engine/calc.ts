import { curInfo } from './format';

export interface CalcItem {
  qty?: unknown;
  price?: unknown;
}

export interface CalcInput {
  items?: CalcItem[];
  discType?: string;
  disc?: unknown;
  taxOn?: boolean;
  tax?: unknown;
  fee?: unknown;
}

export interface CalcResult {
  rows: number[];
  sub: number;
  disc: number;
  tax: number;
  fee: number;
  total: number;
}

const n = (v: unknown): number => +(v as number) || 0;

/**
 * Subtotal, diskon (persen atau nominal), pajak setelah diskon, biaya tambahan, total.
 * Pembulatan per mata uang di setiap langkah, sama seperti prototipe.
 */
export const calc = (d: CalcInput, cur: string = 'IDR'): CalcResult => {
  const dec = curInfo(cur)[1];
  const r = (v: number) => {
    const f = 10 ** dec;
    return Math.round(+(v * f).toPrecision(15)) / f;
  };
  const rows = (d.items || []).map((i) => r(n(i.qty) * n(i.price)));
  const sub = r(rows.reduce((a, b) => a + b, 0));
  let disc = d.discType === 'nominal' ? n(d.disc) : (sub * Math.min(100, n(d.disc))) / 100;
  disc = r(Math.max(0, Math.min(sub, disc)));
  const tax = d.taxOn ? r(((sub - disc) * Math.max(0, n(d.tax))) / 100) : 0;
  const fee = r(Math.max(0, n(d.fee)));
  return { rows, sub, disc, tax, fee, total: r(sub - disc + tax + fee) };
};
