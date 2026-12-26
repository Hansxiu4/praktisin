/* Kompres Gambar: PNG yang ditulis sendiri, pencarian kualitas menurut target, dan orientasi pada file yang dipertahankan. */
import { describe, expect, it } from 'vitest';
import { cariKualitas, cariSkala, denganOrientasi } from '@/lib/tools/gambar/kompres';
import { bacaGambar } from '@/lib/tools/gambar/periksa';
import { kecilkanPng, keRgba } from '@/lib/tools/gambar/png-kecil';
import { bacaPng } from '@/lib/tools/gambar/png';
import { bacaTarget } from '@/lib/tools/gambar/target';
import { satukan } from '@/lib/tools/gambar/jpg';
import type { Byte } from '@/lib/tools/gambar/jenis';
import { chunk, icc, jpg, png, type OpsiPng } from '../contoh/gambar';

const B = (b: Uint8Array): Byte => new Uint8Array(b);
const buat = (o: OpsiPng) => bacaPng(B(png(o)));
const jadi = (p: ReturnType<typeof buat>, warna?: number) => { const r = kecilkanPng(p, warna); return { ...r, png: bacaPng(satukan(r.bagian)) }; };
const halus = (x: number, y: number) => [x * 4 & 255, y * 4 & 255, (x + y) * 2 & 255];

describe('PNG tanpa kehilangan', () => {
  it('piksel sama persis untuk semua jenis, termasuk palet, abu, tembus, interlace, dan 16 bit', () => {
    const T: [string, OpsiPng][] = [
      ['rgb', { w: 64, h: 64, titik: halus }], ['rgba', { w: 64, h: 64, tipe: 6, titik: (x, y) => [...halus(x, y), x * 4 & 255] }],
      ['sedikit warna', { w: 50, h: 9, titik: (x) => [[255, 0, 0], [0, 9, 0], [1, 2, 3]][x % 3] }], ['tembus sedikit', { w: 33, h: 9, tipe: 6, titik: (x) => (x % 2 ? [0, 0, 0, 0] : [9, 8, 7, 128]) }],
      ['abu', { w: 40, h: 40, tipe: 0, titik: (x, y) => [x * y & 255] }], ['abu 1 bit', { w: 19, h: 5, tipe: 0, bit: 1, titik: (x) => [x & 1] }],
      ['palet', { w: 9, h: 9, tipe: 3, bit: 4, titik: (x) => [x % 2], awal: [chunk('PLTE', [0, 0, 0, 10, 200, 10])] }], ['jalin', { w: 21, h: 13, interlace: true, titik: halus }],
      ['kunci warna', { w: 20, h: 20, titik: halus, awal: [chunk('tRNS', [0, 4, 0, 4, 0, 4])] }], ['16 bit', { w: 20, h: 20, bit: 16, titik: (x, y) => [x * 3000, y * 3000, 77] }],
    ];
    for (const [n, o] of T) {
      const p = buat(o), r = jadi(p);
      expect([r.png.w, r.png.h, r.png.bit === 16], n).toEqual([p.w, p.h, p.bit === 16]);
      expect(Buffer.from(keRgba(r.png)).equals(Buffer.from(keRgba(p))), n).toBe(true);
      expect(r.susut, n).toBe(false);
    }
  });
  it('sedikit warna menjadi palet dengan bit sekecil mungkin; saluran alfa yang tidak terpakai dibuang', () => {
    expect(jadi(buat({ w: 50, h: 50, titik: (x) => (x & 1 ? [0, 0, 0] : [255, 255, 255]) })).png).toMatchObject({ bit: 1 });
    expect(jadi(buat({ w: 64, h: 64, titik: (x) => [x * 4, 3, 9] })).png).toMatchObject({ tipe: 3, bit: 8 });
    expect(jadi(buat({ w: 64, h: 64, tipe: 6, titik: (x, y) => [...halus(x, y), 255] })).png.tipe).toBe(2);
  });
  it('profil warna dan orientasi ikut, metadata tidak', () => {
    const p = buat({ w: 20, h: 20, titik: halus, awal: [chunk('gAMA', [0, 0, 100, 0]), chunk('tEXt', Buffer.from('RAHASIA'))] });
    const r = kecilkanPng({ ...p, orient: 6 }), x = bacaPng(satukan(r.bagian));
    expect(x.orient).toBe(6);
    expect(x.chunk.map((c) => c.tipe)).toContain('gAMA');
    expect(Buffer.from(satukan(r.bagian)).toString('latin1')).not.toContain('RAHASIA');
  });
});

describe('PNG dengan warna dikurangi', () => {
  it('paling banyak sejumlah yang diminta, dekat dengan aslinya, dan lebih kecil', () => {
    const p = buat({ w: 128, h: 128, titik: (x, y) => { const n = Math.floor(Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1 * 11); return [x + n + 40, y + n + 40, 240 - x - n]; } }), a = keRgba(p), utuh = satukan(kecilkanPng(p).bagian).length;
    for (const [n, batas] of [[256, 8], [64, 16]] as const) {
      const r = jadi(p, n), b = keRgba(r.png);
      expect(r.susut).toBe(true);
      expect(r.png.plte!.length / 3).toBeLessThanOrEqual(n);
      let s = 0;
      for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
      expect(s / (a.length * 0.75), String(n)).toBeLessThan(batas);
      expect(satukan(r.bagian).length).toBeLessThan(utuh);
    }
  });
  it('transparansi dijaga: titik tembus tetap tembus, titik pekat tetap pekat, dan putih tetap putih', () => {
    const p = buat({ w: 96, h: 96, tipe: 6, titik: (x, y) => (x < 32 ? [9, 9, 9, 0] : y < 32 ? [255, 255, 255, 255] : [x * 2, y * 2, x + y & 255, x > 64 ? 255 : 128]) });
    const a = keRgba(p), b = keRgba(jadi(p, 64).png);
    for (let i = 0; i < a.length; i += 4) {
      if (a[i + 3] === 0) expect(b[i + 3]).toBe(0);
      if (a[i + 3] === 255) expect(b[i + 3]).toBe(255);
      if (a[i + 3] === 128) expect(Math.abs(b[i + 3] - 128)).toBeLessThan(24);
    }
    expect([...b.subarray((10 * 96 + 60) * 4, (10 * 96 + 60) * 4 + 4)]).toEqual([255, 255, 255, 255]);
  });
});

describe('target ukuran', () => {
  const enc = (f: (q: number) => number) => { const L: number[] = []; return { L, f: async (q: number) => { L.push(q); return { size: Math.round(f(q)) } as Blob; } }; };
  it('memilih kualitas tertinggi yang masih di bawah atau sama dengan target', async () => {
    const e = enc((q) => 400_000 * q), r = await cariKualitas(e.f, 200_000 + 100_000);
    expect(r.cukup).toBe(true);
    expect(r.blob.size).toBeLessThanOrEqual(300_000);
    expect(r.blob.size).toBeGreaterThan(294_000);
    expect(e.L.length).toBeLessThanOrEqual(9);
  });
  it('tepat di batas diterima, satu byte lebih ditolak', async () => {
    expect((await cariKualitas(enc(() => 200_000).f, 200_000)).cukup).toBe(true);
    expect((await cariKualitas(enc(() => 200_001).f, 200_000)).cukup).toBe(false);
  });
  it('tidak pernah turun di bawah kualitas yang masih layak', async () => {
    const e = enc((q) => 1e6 * q), r = await cariKualitas(e.f, 1000);
    expect(r.cukup).toBe(false);
    expect(Math.min(...e.L)).toBeGreaterThanOrEqual(0.5);
  });
  it('saran resolusi selalu terbukti mencapai target, dan tidak ada saran bila gambarnya jadi terlalu kecil', async () => {
    const s = (await cariSkala(50_000, 800_000, 4000, async (x) => 800_000 * x))!;
    expect(800_000 * s).toBeLessThanOrEqual(50_000);
    expect(await cariSkala(50_000, 800_000, 4000, async (x) => 800_000 * x * x)).toBeGreaterThan(0.2);
    expect(await cariSkala(10, 800_000, 4000, async (x) => 800_000 * x * x)).toBeNull();
  });
  it('isian target: 200 KB berarti 200.000 byte; yang tidak jelas ditolak', () => {
    for (const [s, n] of [['200', 200_000], ['1.500', 1_500_000], [' 75 KB ', 75_000], ['10', 10_000], ['25000', 25_000_000], ['', null], ['abc', null], ['0', null], ['9', null], ['-5', null], ['1,5', null], ['2.5', null], ['25001', null]] as const) expect(bacaTarget(s), s).toBe(n);
  });
});

describe('file yang dipertahankan', () => {
  it('orientasi tetap tertulis walau metadata lain dibuang', () => {
    const j = bacaGambar(B(jpg({ w: 40, h: 24, warna: halus as never, orient: 6, gps: true, icc: icc() }))), b = satukan(denganOrientasi(j));
    expect(bacaGambar(b)).toMatchObject({ orient: 6, w: 24, h: 40, lebar: true });
    expect(Buffer.from(b).toString('latin1')).not.toMatch(/RAHASIA/);
    const p = { ...bacaGambar(B(png({ w: 9, h: 5, titik: halus }))), orient: 8 };
    expect(bacaGambar(satukan(denganOrientasi(p))).orient).toBe(8);
    const lurus = bacaGambar(B(jpg({ w: 8, h: 8, warna: halus as never })));
    expect(satukan(denganOrientasi(lurus))).toEqual(satukan(lurus.bersih()));
  });
});
