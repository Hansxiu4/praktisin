import { describe, expect, it } from 'vitest';
import { calc } from '@/lib/engine/calc';
import { money, num, qty, date, terbilang } from '@/lib/engine/format';

describe('perhitungan', () => {
  it('subtotal 2.500.000, diskon 12,5%, pajak 11%, biaya 20.000 = Rp2.448.125', () => {
    const r = calc({ items: [{ qty: 1, price: 2500000 }], discType: 'percent', disc: 12.5, taxOn: true, tax: 11, fee: 20000 });
    expect(r.sub).toBe(2500000);
    expect(r.disc).toBe(312500);
    expect(r.tax).toBe(240625);
    expect(r.total).toBe(2448125);
    expect(money(r.total)).toBe('Rp2.448.125');
  });

  it('diskon nominal tidak melebihi subtotal, nilai negatif diabaikan', () => {
    expect(calc({ items: [{ qty: 2, price: 1000 }], discType: 'nominal', disc: 5000 }).total).toBe(0);
    expect(calc({ items: [{ qty: 1, price: 1000 }], discType: 'percent', disc: 150 }).total).toBe(0);
    expect(calc({ items: [{ qty: 1, price: 1000 }], fee: -50 }).total).toBe(1000);
    expect(calc({ items: [{ qty: 1, price: 1000 }], taxOn: false, tax: 11 }).tax).toBe(0);
  });

  /* Pembanding eksak dengan BigInt. Nilai dalam satuan terkecil (rupiah atau sen),
     persen dalam per sepuluh ribu (2 desimal). Pembulatan setengah ke atas seperti Math.round. */
  const div = (a: bigint, b: bigint) => (2n * a + b) / (2n * b);
  const ref = (items: { q: number; p: number }[], pct: number, nominal: number | null, tax: number | null, fee: number, f: bigint) => {
    const sub = items.reduce((a, i) => a + BigInt(i.q) * BigInt(Math.round(i.p * Number(f))), 0n);
    let disc = nominal != null ? BigInt(Math.round(nominal * Number(f))) : div(sub * BigInt(Math.round(Math.min(100, pct) * 100)), 10000n);
    if (disc > sub) disc = sub;
    const t = tax != null ? div((sub - disc) * BigInt(Math.round(tax * 100)), 10000n) : 0n;
    return sub - disc + t + BigInt(Math.round(fee * Number(f)));
  };

  let seed = 20270115;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));

  for (const [cur, dec] of [['IDR', 0], ['USD', 2]] as const)
    it(`acak 2.000 kasus cocok dengan BigInt (${cur})`, () => {
      const f = 10n ** BigInt(dec);
      for (let n = 0; n < 2000; n++) {
        const items = Array.from({ length: int(1, 12) }, () => ({ q: int(1, 500), p: int(0, 50_000_000) / 10 ** dec }));
        const useNominal = rnd() < 0.3;
        const pct = int(0, 10000) / 100;
        const sub = items.reduce((a, i) => a + i.q * i.p, 0);
        const nominal = useNominal ? int(0, Math.floor(sub * 10 ** dec)) / 10 ** dec : null;
        const tax = rnd() < 0.6 ? int(0, 3000) / 100 : null;
        const fee = int(0, 1_000_000) / 10 ** dec;
        const r = calc({ items: items.map((i) => ({ qty: i.q, price: i.p })), discType: useNominal ? 'nominal' : 'percent', disc: useNominal ? nominal : pct, taxOn: tax != null, tax: tax ?? '', fee }, cur);
        const expected = ref(items, pct, nominal, tax, fee, f);
        expect(BigInt(Math.round(r.total * 10 ** dec)), JSON.stringify({ items, pct, nominal, tax, fee })).toBe(expected);
      }
    });
});

describe('format', () => {
  it('angka dan uang gaya Indonesia', () => {
    expect(num(1234567)).toBe('1.234.567');
    expect(money(1500000)).toBe('Rp1.500.000');
    expect(money(1234.5, 'USD')).toBe('US$1.234,50');
    expect(money(-2000)).toBe('-Rp2.000');
    expect(qty(2.5)).toBe('2,5');
    expect(date('2027-01-15')).toBe('15 Januari 2027');
    expect(date('salah')).toBe('');
  });
});

describe('terbilang', () => {
  it('kasus wajib', () => {
    expect(terbilang(1000)).toBe('seribu');
    expect(terbilang(2500000)).toBe('dua juta lima ratus ribu');
    expect(terbilang(1001001001)).toBe('satu miliar satu juta seribu satu');
  });
  it('kasus lain', () => {
    expect(terbilang(0)).toBe('nol');
    expect(terbilang(11)).toBe('sebelas');
    expect(terbilang(100)).toBe('seratus');
    expect(terbilang(115)).toBe('seratus lima belas');
    expect(terbilang(2448125)).toBe('dua juta empat ratus empat puluh delapan ribu seratus dua puluh lima');
    expect(terbilang(1e12)).toBe('satu triliun');
    expect(terbilang(1e15)).toBe('nominal terlalu besar');
  });
});
