/* Kompres PDF: saringan data, ukuran tampil gambar, dan pilihan gambar yang boleh menjadi JPG. Kompresnya diuji di browser (kecil.spec.ts). */
import { describe, expect, it } from 'vitest';
import { tanpaSaringan } from '@/lib/tools/kecil/aliran';
import { keRgba } from '@/lib/tools/kecil/pdf';
import { kali, SATU, telusuri, type M } from '@/lib/tools/kecil/ukuran';

const cari = (s: string, m: M = SATU) => { const L: [string, number, number][] = []; telusuri(s, m, (n, u) => L.push([n, Math.round(Math.hypot(u[0], u[1])), Math.round(Math.hypot(u[2], u[3]))])); return L; };

describe('ukuran tampil gambar', () => {
  it('q, Q, cm bertingkat, dan putaran', () => {
    expect(cari('q 200 0 0 100 5 5 cm /A Do Q q 2 0 0 2 0 0 cm 0 50 -30 0 0 0 cm /B Do Q /C Do')).toEqual([['A', 200, 100], ['B', 100, 60], ['C', 1, 1]]);
    expect(cari('Q Q 3 0 0 3 0 0 cm/A Do')).toEqual([['A', 3, 3]]);
    expect(kali([2, 0, 0, 2, 1, 1], [1, 0, 0, 1, 10, 20])).toEqual([2, 0, 0, 2, 11, 21]);
  });
  it('teks, komentar, kamus, dan gambar sebaris tidak disalahartikan', () => {
    expect(cari('BT (a \\) /X Do ( bersarang /Y Do )) Tj <2F5A> Tj [(q) -5 (Q)] TJ ET % /K Do\n/P <</MCID 0>> BDC q 7 0 0 7 0 0 cm /A Do Q EMC')).toEqual([['A', 7, 7]]);
    expect(cari('BI /W 2 /H 2 ID \x00/X Do q\x01 EI\nq 4 0 0 4 0 0 cm /Gambar#20Satu Do Q')).toEqual([['Gambar Satu', 4, 4]]);
    expect(cari('q .5 0 0 -.5 0 0 cm 10 0 0 10 0 0 cm /A Do')).toEqual([['A', 5, 5]]);
    expect(cari('(teks tanpa penutup /A Do')).toEqual([]);
  });
  it('isi 5 MB ditelusuri kurang dari 3 detik', () => {
    const t = performance.now();
    expect(cari('0.5 0.25 m 10 20 l S (abc) Tj '.repeat(170000) + '/A Do')).toHaveLength(1);
    expect(performance.now() - t).toBeLessThan(3000);
  });
});

it('saringan baris PNG dan TIFF dibatalkan', () => {
  const asli = Uint8Array.from({ length: 36 }, (_, i) => (i * 37) % 256), n = 12, bpp = 3;
  const png = new Uint8Array(39);
  for (const [y, f] of [1, 3, 4].entries()) {
    png[y * 13] = f;
    for (let i = 0; i < n; i++) {
      const p = y * n + i, a = i >= bpp ? asli[p - bpp] : 0, u = y ? asli[p - n] : 0, c = y && i >= bpp ? asli[p - n - bpp] : 0, pa = Math.abs(u - c), pb = Math.abs(a - c), pc = Math.abs(a + u - 2 * c);
      png[y * 13 + 1 + i] = asli[p] - (f === 1 ? a : f === 3 ? a + u >> 1 : pa <= pb && pa <= pc ? a : pb <= pc ? u : c);
    }
  }
  expect(tanpaSaringan(png, 15, 3, 8, 4)).toEqual(asli);
  const tiff = asli.map((v, i) => (i % n >= bpp ? v - asli[i - bpp] : v));
  expect(tanpaSaringan(tiff, 2, 3, 8, 4)).toEqual(asli);
  expect(tanpaSaringan(asli, 1, 3, 8, 4)).toBe(asli);
});

it('gambar dengan sedikit warna dibiarkan, foto diubah, dan data yang kurang ditolak', () => {
  const foto = Uint8Array.from({ length: 3 * 4096 }, (_, i) => (i * 7919) >> 3);
  expect(keRgba(foto, 3, 4096)!.subarray(0, 8)).toEqual(Uint8ClampedArray.of(foto[0], foto[1], foto[2], 255, foto[3], foto[4], foto[5], 255));
  expect(keRgba(new Uint8Array(3 * 4096).fill(200), 3, 4096)).toBeNull();
  expect(keRgba(foto.subarray(0, 100), 3, 4096)).toBeNull();
});
