/* Toast: pesan yang sama tidak menumpuk, dan pesan dengan tombol aksi tidak pernah tergusur. */
import { describe, expect, it } from 'vitest';
import { diHalaman, tambahToast, type Toast } from '@/lib/toast';

const T = (id: number, msg: string, act?: string): Toast => ({ id, msg, kind: 'ok', act: act ? [act, () => {}] : undefined });
const susun = (L: Toast[]) => L.reduce<Toast[]>(tambahToast, []).map((t) => [t.id, t.msg]);

describe('tambahToast', () => {
  it('pesan yang sama diperbarui di tempatnya', () => {
    expect(susun([T(1, 'a'), T(2, 'b'), T(3, 'a'), T(4, 'a')])).toEqual([[4, 'a'], [2, 'b']]);
    expect(tambahToast([T(1, 'a')], { ...T(2, 'a'), kind: 'err' })).toHaveLength(2);
  });
  it('paling banyak tiga; yang tanpa tombol tergusur lebih dulu', () => {
    expect(susun([T(1, 'a'), T(2, 'b'), T(3, 'c'), T(4, 'd')])).toEqual([[2, 'b'], [3, 'c'], [4, 'd']]);
    expect(susun([T(1, 'hapus', 'Urungkan'), T(2, 'b'), T(3, 'c'), T(4, 'd'), T(5, 'e')])).toEqual([[1, 'hapus'], [4, 'd'], [5, 'e']]);
  });
  it('dua Urungkan dengan teks sama tetap dua, dan tidak hilang karena pesan biasa berteks sama', () => {
    expect(susun([T(1, 'x', 'Urungkan'), T(2, 'x', 'Urungkan'), T(3, 'x')])).toEqual([[1, 'x'], [2, 'x'], [3, 'x']]);
    expect(susun([1, 2, 3, 4].map((i) => T(i, 'x', 'Urungkan')))).toHaveLength(4);
  });
});

describe('diHalaman', () => {
  const U = (id: number, di: string): Toast => ({ ...T(id, 'hapus', 'Urungkan'), di });
  it('pesan dengan tombol hanya hidup di halaman asalnya; pesan biasa ikut berpindah', () => {
    expect(diHalaman([U(1, '/tools/gabung-pdf/'), { ...T(2, 'b'), di: '/tools/gabung-pdf/' }], '/tools/').map((t) => t.id)).toEqual([2]);
    expect(diHalaman([U(1, '/buat/cv/')], '/buat/cv').map((t) => t.id), 'garis miring di akhir tidak berpengaruh').toEqual([1]);
  });
  it('daftar yang tidak berubah tetap objek yang sama, supaya tidak digambar ulang', () => {
    const L = [T(1, 'a')];
    expect(diHalaman(L, '/')).toBe(L);
  });
});
