/* Pembaca angka dan penulis terbilang untuk /tools/terbilang-rupiah/. */
import { describe, expect, it } from 'vitest';
import { bacaAngka, type Bacaan } from '@/lib/tools/terbilang/baca';
import { tulisAngka, tulisTerbilang } from '@/lib/tools/terbilang/tulis';

const tulis = (s: string) => {
  const r = bacaAngka(s);
  if (r.jenis !== 'angka') throw new Error(`${JSON.stringify(s)}: ${JSON.stringify(r)}`);
  return tulisTerbilang(r, { rupiah: true, gaya: 'kecil' });
};
const galat = (s: string): Extract<Bacaan, { jenis: 'galat' }> => {
  const r = bacaAngka(s);
  if (r.jenis !== 'galat') throw new Error(`${JSON.stringify(s)} terbaca: ${JSON.stringify(r)}`);
  return r;
};
const NB = '\u00a0', NNB = '\u202f', MINUS = '\u2212';

describe('angka yang diterima', () => {
  it.each([
    ['1500000', 'satu juta lima ratus ribu rupiah'],
    ['1.500.000', 'satu juta lima ratus ribu rupiah'],
    ['Rp 1.500.000,00', 'satu juta lima ratus ribu rupiah'],
    ['Rp1.250,50', 'seribu dua ratus lima puluh rupiah lima puluh sen'],
    ['1.250,5', 'seribu dua ratus lima puluh rupiah lima puluh sen'],
    ['0', 'nol rupiah'],
    ['1.500', 'seribu lima ratus rupiah'],
    ['1.250,05', 'seribu dua ratus lima puluh rupiah lima sen'],
    ['0,75', 'nol rupiah tujuh puluh lima sen'],
    ['999.999.999.999.999', 'sembilan ratus sembilan puluh sembilan triliun sembilan ratus sembilan puluh sembilan miliar sembilan ratus sembilan puluh sembilan juta sembilan ratus sembilan puluh sembilan ribu sembilan ratus sembilan puluh sembilan rupiah'],
  ])('%s', (a, b) => expect(tulis(a)).toBe(b));

  it.each([
    ['spasi di tepi', '  1.500  '],
    ['spasi tak terputus dari Excel', `${NB}Rp${NB}1.500,00${NB}`],
    ['spasi tak terputus sempit', `Rp${NNB}1.500`],
    ['banyak spasi (format akuntansi)', ' Rp           1.500,00 '],
    ['baris baru di akhir', '1.500\r\n'],
    ['baris baru di awal', '\n1.500'],
    ['tab dari sel', '\t1.500\t'],
    ['tanda BOM dan spasi nol', '\ufeff1.500\u200b'],
    ['Rp.', 'Rp. 1.500'],
    ['Rp. tanpa spasi', 'Rp.1.500'],
    ['rp kecil', 'rp1500'],
    ['IDR', 'IDR 1.500'],
    ['IDR tanpa spasi', 'idr1500'],
    ['nol di depan', '0001500'],
    ['nol di depan dengan titik', '001.500'],
    ['akhiran ,-', 'Rp1.500,-'],
  ])('%s', (_, s) => expect(tulis(s)).toBe('seribu lima ratus rupiah'));
});

describe('kosong bukan galat', () => {
  it.each(['', '   ', NB, '\n', 'Rp', 'Rp. ', 'IDR'])('%j', (s) => expect(bacaAngka(s)).toEqual({ jenis: 'kosong' }));
});

describe('angka yang ditolak dengan contoh yang benar', () => {
  it.each([
    ['1,500,000', /koma/i, '1.500.000'],
    ['1,500', /dua angka/i, '1.500'],
    ['1,500.00', /tertukar/i, '1.500,00'],
    ['1,500,000.00', /tertukar/i, '1.500.000,00'],
    ['1.5', /titik/i, '1,5'],
    ['1.50', /titik/i, '1,5'],
    ['0.500', /titik/i, '1.500'],
    ['15.00.000', /titik/i, '1.500.000'],
    ['1500.000', /titik/i, '1.500.000'],
    ['1..500', /titik/i, '1.500'],
    ['.500', /titik/i, '1.500'],
    ['1.500.', /titik/i, '1.500'],
    ['1.500,', /koma/i, '1.500,50'],
    [',50', /koma/i, '0,50'],
    ['-5', /minus|negatif/i, '5.000'],
    ['- Rp5.000', /minus|negatif/i, '5.000'],
    ['Rp -5.000', /minus|negatif/i, '5.000'],
    [`${MINUS}5.000`, /minus|negatif/i, '5.000'],
    ['\u20135.000', /minus|negatif/i, '5.000'],
    ['5.000-', /minus|negatif/i, '5.000'],
    ['(5.000)', /minus|negatif/i, '5.000'],
    ['Rp(5.000,00)', /minus|negatif/i, '5.000'],
    ['abc', /angka/i, '1.500.000'],
    ['1.500a', /angka/i, '1.500.000'],
    ['1e6', /angka/i, '1.500.000'],
    ['$1.500', /angka/i, '1.500.000'],
    ['5000+5000', /angka/i, '1.500.000'],
    ['1.250,505', /dua angka/i, '1.250,50'],
    ['1.250,5,5', /koma/i, '1.500.000'],
    ['1 500 000', /spasi/i, '1.500.000'],
    [`1${NB}500`, /spasi/i, '1.500.000'],
    ['1500 2000', /spasi|satu angka/i, '1.500.000'],
    ['1500\n2000', /satu angka/i, '1.500.000'],
    ['1500\t2000', /satu angka/i, '1.500.000'],
    ['1.000.000.000.000.000', /999\.999\.999\.999\.999/, '999.999.999.999.999'],
    ['1000000000000000', /999\.999\.999\.999\.999/, '999.999.999.999.999'],
    ['999.999.999.999.999,01', /999\.999\.999\.999\.999/, '999.999.999.999.999'],
  ])('%j', (s, pesan, contoh) => {
    const r = galat(s);
    expect(r.pesan).toMatch(pesan);
    expect(r.contoh).toContain(contoh);
  });

  it('setiap contoh yang ditawarkan memang diterima', () => {
    for (const s of ['1,500,000', '1,500', '1,500.00', '1.5', '15.00.000', '-5', 'abc', '1.250,505', '1.500,', ',50', '1 500', '1\n2', '9999999999999999'])
      for (const c of galat(s).contoh.match(/\d[\d.,]*\d|\d/g)!) expect(bacaAngka(c).jenis, `${s}: contoh ${c}`).toBe('angka');
  });

  it('ribuan nol di depan tidak menambah batas digit', () => {
    expect(bacaAngka('0000000000000000001')).toEqual({ jenis: 'angka', rupiah: 1, sen: 0 });
  });
});

describe('penulisan hasil', () => {
  const n = { rupiah: 1500000, sen: 0 }, s = { rupiah: 1250, sen: 50 };
  it('gaya huruf', () => {
    expect(tulisTerbilang(n, { rupiah: true, gaya: 'awal' })).toBe('Satu juta lima ratus ribu rupiah');
    expect(tulisTerbilang(n, { rupiah: true, gaya: 'besar' })).toBe('SATU JUTA LIMA RATUS RIBU RUPIAH');
    expect(tulisTerbilang(n, { rupiah: true, gaya: 'kecil' })).toBe('satu juta lima ratus ribu rupiah');
  });
  it('tanpa kata rupiah', () => expect(tulisTerbilang(n, { rupiah: false, gaya: 'kecil' })).toBe('satu juta lima ratus ribu'));
  it('kata rupiah tetap ditulis bila ada sen, agar "lima puluh lima puluh sen" tidak rancu', () =>
    expect(tulisTerbilang(s, { rupiah: false, gaya: 'kecil' })).toBe('seribu dua ratus lima puluh rupiah lima puluh sen'));
  it('angka untuk disalin', () => {
    expect(tulisAngka(n)).toBe('Rp1.500.000');
    expect(tulisAngka(s)).toBe('Rp1.250,50');
    expect(tulisAngka({ rupiah: 0, sen: 5 })).toBe('Rp0,05');
    expect(tulisAngka({ rupiah: 999999999999999, sen: 0 })).toBe('Rp999.999.999.999.999');
  });
});
