/* Pembaca header HEIC: ukuran, orientasi, warna, bit, dan salinan netral untuk pembuka bawaan browser. Contohnya dibuat tests/contoh/heic/buat.swift. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { bacaHeic, sdr } from '@/lib/tools/gambar/heic';
import { GalatFile, RUSAK, TERPOTONG, type Byte } from '@/lib/tools/gambar/jenis';

const heic = (n: string): Byte => new Uint8Array(readFileSync(path.resolve(import.meta.dirname, '../contoh/heic', n + '.heic')));
const cari = (b: Uint8Array, s: string) => Buffer.from(b).indexOf(s, 0, 'latin1');

describe('header HEIC', () => {
  it('ukuran tampil dan orientasi dari irot; cermin diserahkan ke libheif', () => {
    for (const [n, w, h, orient, cermin] of [[1, 96, 64, 1, false], [2, 96, 64, 1, true], [3, 96, 64, 3, false], [4, 96, 64, 1, true], [5, 64, 96, 1, true], [6, 64, 96, 6, false], [7, 64, 96, 1, true], [8, 64, 96, 8, false]] as const) {
      const x = bacaHeic(heic(`arah-${n}`));
      expect([x.w, x.h, x.w0, x.h0], String(n)).toEqual([w, h, 96, 64]);
      expect(!x.netral, `cermin ${n}`).toBe(cermin);
      if (!cermin) expect(x.orient, String(n)).toBe(orient);
    }
  });

  it('foto berpetak memakai ukuran gambar utama, bukan ukuran petaknya', () => {
    const x = bacaHeic(heic('petak'));
    expect([x.w, x.h, x.orient, x.banyak]).toEqual([900, 1300, 6, false]);
  });

  it('salinan netral: hanya sudut putar dan orientasi EXIF yang berubah, ukuran file tetap', () => {
    const b = heic('arah-6'), n = bacaHeic(b).netral!();
    expect(n.length).toBe(b.length);
    const beda = [...b.keys()].filter((i) => b[i] !== n[i]);
    expect(beda).toHaveLength(2);
    expect(beda[0]).toBe(cari(b, 'irot') + 4);
    expect(n[beda[0]]).toBe(0);
    expect([b[beda[1]], n[beda[1]]]).toEqual([6, 1]);
    expect(b[cari(b, 'irot') + 4], 'file asli tidak disentuh').toBe(3);
  });

  it('warna: P3 dari profil, bit, HDR, dan bagian tembus', () => {
    expect(bacaHeic(heic('arah-1'))).toMatchObject({ p3: false, bit: 8, hdr: 0, alfa: false });
    expect(bacaHeic(heic('p3'))).toMatchObject({ p3: true, bit: 8, hdr: 0 });
    expect(bacaHeic(heic('sepuluh-bit'))).toMatchObject({ p3: true, bit: 10, hdr: 0 });
    expect(bacaHeic(heic('hdr'))).toMatchObject({ bit: 10, hdr: 16 });
    expect(bacaHeic(heic('alfa'))).toMatchObject({ alfa: true });
  });

  it('terpotong dan rusak ditolak dengan pesan', () => {
    const b = heic('arah-1');
    for (const n of [30, 200, b.length - 40]) expect(() => bacaHeic(b.subarray(0, n)), String(n)).toThrow(TERPOTONG);
    const tanpaUkuran = b.slice();
    tanpaUkuran.set(Buffer.from('xxxx'), cari(b, 'ispe'));
    expect(() => bacaHeic(tanpaUkuran)).toThrow(RUSAK);
    for (let i = 36; i < 460; i += 3) { // byte acak yang rusak tidak boleh menjadi galat selain GalatFile
      const x = b.slice();
      x[i] ^= 0xff;
      try { bacaHeic(x); } catch (e) { expect(e, String(i)).toBeInstanceOf(GalatFile); }
    }
  });
});

describe('sdr', () => {
  it('PQ BT.2020 kembali ke warna aslinya, bukan pucat', () => {
    // nilai PQ dari libheif untuk merah, hijau, biru, kuning di hdr.heic (dibuat dari P3 220,30,30 dan seterusnya)
    const d = new Uint8ClampedArray([131, 75, 50, 255, 89, 123, 75, 255, 74, 78, 133, 255, 139, 135, 66, 255]);
    sdr(d, 16, 9);
    for (const [i, asli] of [[220, 30, 30], [30, 170, 60], [30, 60, 200], [235, 200, 40]].entries())
      for (let k = 0; k < 3; k++) expect(Math.abs(d[i * 4 + k] - asli[k]), `warna ${i} kanal ${k}: ${d.subarray(i * 4, i * 4 + 3)}`).toBeLessThan(30);
    expect(d[3]).toBe(255);
  });
});
