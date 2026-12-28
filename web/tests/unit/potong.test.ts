/* Geometri putar, luruskan, potong, dan ubah ukuran; serta susunan lembar pas foto. */
import { describe, expect, it } from 'vitest';
import { adaUbahan, bacaCm, bingkai, dalamRasio, geser, matriksPotong, PENUH, potongRasio, tarik, ukuranHasil, UTUH, wilayah, type Bentuk } from '@/lib/tools/gambar/potong';
import { dpiCetak, KERTAS, muatPenuh, pxCetak, susunLembar } from '@/lib/tools/gambar/pasfoto';

const dekat = (a: number, b: number, d = 1e-9) => expect(Math.abs(a - b), `${a} dan ${b}`).toBeLessThanOrEqual(d);
/** Titik gambar asal menjadi titik kanvas hasil. */
const pindah = (m: readonly number[], x: number, y: number) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

describe('bingkai dan potongan', () => {
  it('tanpa ubahan: ukuran dan letaknya sama persis', () => {
    expect(adaUbahan(UTUH)).toBe(false);
    expect(wilayah(4031, 3023, UTUH)).toEqual({ x: 0, y: 0, w: 4031, h: 3023 });
    expect(matriksPotong(4031, 3023, UTUH)).toEqual([1, 0, 0, 1, 0, 0]);
  });

  it('putaran 90 derajat jatuh tepat di piksel, juga untuk sisi ganjil', () => {
    const w = 5, h = 3;
    const sudut: Record<number, number[]> = { 90: [3, 0], 180: [5, 3], 270: [0, 5] }; // letak sudut kiri atas gambar asal
    for (const putar of [90, 180, 270] as const) {
      const b: Bentuk = { ...UTUH, putar }, k = wilayah(w, h, b), m = matriksPotong(w, h, b);
      expect([k.w, k.h]).toEqual(putar === 180 ? [5, 3] : [3, 5]);
      expect(pindah(m, 0, 0)).toEqual(sudut[putar]);
      expect(m.every(Number.isInteger)).toBe(true);
    }
  });

  it('meluruskan: bingkai tetap sebanding dan tidak pernah memuat sudut kosong', () => {
    for (const [w, h] of [[4000, 3000], [3000, 4000], [1000, 1000], [5000, 700]]) for (const lurus of [-15, -3.5, 0.5, 7, 15]) for (const putar of [0, 90] as const) {
      const b = { ...UTUH, putar, lurus }, F = bingkai(w, h, b), W = putar ? h : w, H = putar ? w : h;
      dekat(F.w / F.h, W / H, W / H * (3 / F.w + 3 / F.h)); // pembulatan, dan satu piksel per sisi
      expect(F.w).toBeLessThan(W);
      const k = wilayah(w, h, b), [a, c, d, e, x, y] = matriksPotong(w, h, b), det = a * e - c * d;
      for (const [u, v] of [[0, 0], [k.w, 0], [0, k.h], [k.w, k.h]]) { // sudut hasil kembali ke gambar asal
        const sx = (e * (u - x) - d * (v - y)) / det, sy = (a * (v - y) - c * (u - x)) / det;
        expect(sx).toBeGreaterThanOrEqual(-0.01); expect(sx).toBeLessThanOrEqual(w + 0.01);
        expect(sy).toBeGreaterThanOrEqual(-0.01); expect(sy).toBeLessThanOrEqual(h + 0.01);
      }
    }
  });

  it('rasio: potongan terbesar di tengah, dan pikselnya tepat pada rasionya', () => {
    for (const [r, w, h] of [[1, 3000, 3000], [4 / 5, 2400, 3000], [16 / 9, 4000, 2250], [9 / 16, 1688, 3000]] as const) {
      const potong = potongRasio(4000, 3000, r), k = wilayah(4000, 3000, { ...UTUH, potong, rasio: r });
      expect([k.w, k.h]).toEqual([w, h]);
      dekat(potong.x + potong.w / 2, 0.5);
      dekat(potong.y + potong.h / 2, 0.5);
      expect(k.x + k.w).toBeLessThanOrEqual(4000);
    }
  });

  it('digeser dan ditarik: tidak pernah keluar bingkai, dan rasio terkunci tetap', () => {
    const p = { x: 0.2, y: 0.2, w: 0.4, h: 0.5 };
    expect(geser(p, 5, -5)).toEqual({ x: 0.6, y: 0, w: 0.4, h: 0.5 });
    const t = tarik(p, 'nb', 0.1, 0.2, null);
    dekat(t.w, 0.5); dekat(t.h, 0.7); dekat(t.x, 0.2);
    const k = tarik(p, 'ka', -0.9, -0.9, null); // lewat tepi kiri dan atas: sudut seberangnya tetap di tempat
    expect(k.x).toBe(0); dekat(k.w, 0.6); expect(k.y).toBe(0); dekat(k.h, 0.7);
    expect(tarik(p, 'kb', -9, -9, null).w).toBeGreaterThan(0);
    for (const s of ['ka', 'na', 'kb', 'nb'] as const) for (const [dx, dy] of [[0.3, 0.1], [-0.3, -0.2], [2, 2], [-2, -2], [2, -2]]) {
      const q = tarik({ x: 0.3, y: 0.3, w: 0.3, h: 0.4 }, s, dx, dy, 0.75);
      dekat(q.w / q.h, 0.75);
      expect(Math.min(q.x, q.y)).toBeGreaterThanOrEqual(-1e-9);
      expect(Math.max(q.x + q.w, q.y + q.h)).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  it('rasio lain di dalam potongan yang sama tidak pernah melebar keluar, dan bagian atas lebih dijaga', () => {
    const k = { x: 0.1, y: 0.1, w: 0.6, h: 0.8 };
    const sempit = dalamRasio(k, 1000, 1000, 2 / 3), lebar = dalamRasio(k, 1000, 1000, 1);
    dekat(sempit.h, 0.8); dekat(sempit.w, 0.8 * 2 / 3); dekat(sempit.x + sempit.w / 2, 0.4);
    dekat(lebar.w, 0.6); dekat(lebar.h, 0.6);
    expect(lebar.y - k.y).toBeLessThan(k.y + k.h - lebar.y - lebar.h);
    expect(dalamRasio(PENUH, 300, 400, 0.75)).toEqual(PENUH);
  });
});

describe('ukuran hasil', () => {
  it('rasio terkunci memakai sisi yang diisi; tanpa kunci keduanya bebas; kosong berarti tetap', () => {
    expect(ukuranHasil(4000, 3000, { cara: 'piksel', w: 800, h: null, kunci: true })).toEqual([800, 600]);
    expect(ukuranHasil(4000, 3000, { cara: 'piksel', w: null, h: 1000, kunci: true })).toEqual([1333, 1000]);
    expect(ukuranHasil(4000, 3000, { cara: 'piksel', w: 100, h: 900, kunci: false })).toEqual([100, 900]);
    expect(ukuranHasil(4000, 3000, { cara: 'piksel', w: null, h: null, kunci: true })).toEqual([4000, 3000]);
    expect(ukuranHasil(4000, 3000, { cara: 'persen', p: 25 })).toEqual([1000, 750]);
    expect(ukuranHasil(10, 3, { cara: 'persen', p: 1 })).toEqual([1, 1]);
  });
});

describe('pas foto', () => {
  it('ukuran cetak 300 dpi dan resolusi sebenarnya', () => {
    expect([2, 3, 4, 6].map(pxCetak)).toEqual([236, 354, 472, 709]);
    expect(dpiCetak(354, 3)).toBe(300);
    expect(dpiCetak(177, 3)).toBe(150);
  });

  it('isian cm menerima koma dan titik, dan menolak yang tidak wajar', () => {
    expect(['3', '3,5', ' 3.5 cm', '20'].map(bacaCm)).toEqual([3, 3.5, 3.5, 20]);
    for (const s of ['', '0', '0,9', '21', 'abc', '3,5,1', '-3']) expect(bacaCm(s), s).toBeNull();
  });

  it('susunan: tidak bertumpuk, tidak keluar kertas, dan yang tidak muat dihitung', () => {
    for (const k of ['4r', 'a4'] as const) {
      const L = [{ w: 4, h: 6, n: 2 }, { w: 3, h: 4, n: 4 }, { w: 2, h: 3, n: 3 }], S = susunLembar(k, L);
      expect([S.w, S.h].sort((a, b) => a - b)).toEqual(KERTAS[k].ukuran);
      expect(S.letak.length + S.sisa).toBe(9);
      const R = S.letak.map((p) => ({ x: p.x, y: p.y, w: L[p.i].w, h: L[p.i].h }));
      for (const [i, a] of R.entries()) {
        expect(Math.min(a.x, a.y)).toBeGreaterThanOrEqual(KERTAS[k].tepi - 1e-9);
        expect(a.x + a.w).toBeLessThanOrEqual(S.w - KERTAS[k].tepi + 1e-9);
        expect(a.y + a.h).toBeLessThanOrEqual(S.h - KERTAS[k].tepi + 1e-9);
        for (const b of R.slice(i + 1)) expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
      }
    }
    expect(susunLembar('a4', [{ w: 4, h: 6, n: 2 }, { w: 3, h: 4, n: 4 }, { w: 2, h: 3, n: 3 }]).sisa).toBe(0);
    expect(susunLembar('4r', [{ w: 4, h: 6, n: 50 }]).sisa).toBeGreaterThan(0);
    expect(susunLembar('4r', [{ w: 20, h: 20, n: 1 }])).toMatchObject({ letak: [], sisa: 1 });
  });

  it('isi penuh: jumlah terbanyak yang benar-benar muat bersama ukuran lain', () => {
    expect(muatPenuh('4r', [{ w: 3, h: 4, n: 0 }], 0)).toBe(9);
    const L = [{ w: 4, h: 6, n: 2 }, { w: 2, h: 3, n: 0 }], n = muatPenuh('4r', L, 1);
    expect(n).toBeGreaterThan(0);
    expect(susunLembar('4r', [L[0], { ...L[1], n }]).sisa).toBe(0);
    expect(susunLembar('4r', [L[0], { ...L[1], n: n + 1 }]).sisa).toBeGreaterThan(0);
  });
});
