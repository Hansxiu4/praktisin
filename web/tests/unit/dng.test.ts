/* DNG: contoh buatan sendiri dibuka flashraw sungguhan (build Node), pratinjau penuh, dan pesan galatnya. */
import { FlashRaw, init } from 'flashraw';
import { beforeAll, describe, expect, it } from 'vitest';
import { BATAS_DNG } from '@/lib/tools/gambar/batas';
import { galatDng, pratinjauPenuh } from '@/lib/tools/gambar/dng';
import { kenali } from '@/lib/tools/gambar/jenis';
import { TOOLS } from '@/lib/tools/registry';
import { dng } from '../contoh/dng';
import { jpg } from '../contoh/gambar';

const warna = (w: number, h: number) => (x: number, y: number) => (y < h / 2 ? (x < w / 2 ? [220, 30, 30] : [30, 170, 60]) : x < w / 2 ? [30, 60, 200] : [235, 200, 40]);
const foto = (w: number, h: number) => ({ jpg: Buffer.from(jpg({ w, h, warna: warna(w, h) })), w, h });
beforeAll(() => init({ threads: false }));

describe('DNG', () => {
  it('ukuran menurut metadata tanpa pinggiran sensor, dan pratinjau penuh ditemukan beserta letaknya', async () => {
    const b = dng({ w: 96, h: 64, warna: warna(96, 64), pratinjau: foto(96, 64) });
    expect(kenali(b)).toBe('dng');
    const r = await FlashRaw.open(b), p = pratinjauPenuh(r.metadata)!;
    expect([r.metadata.width, r.metadata.height, r.metadata.rawWidth]).toEqual([96, 64, 112]);
    expect([p.width, p.height]).toEqual([96, 64]);
    expect([...b.subarray(p.offset, p.offset + 2), ...b.subarray(p.offset + p.byteLength - 2, p.offset + p.byteLength)]).toEqual([0xff, 0xd8, 0xff, 0xd9]);
    r.close();
  });

  it('hanya pratinjau JPG yang setara resolusi penuh yang ditawarkan', () => {
    const m = (width: number, height: number, encoding = 'jpeg') => ({ width: 4000, height: 3000, previews: [{ width, height, encoding }] }) as unknown as Parameters<typeof pratinjauPenuh>[0];
    for (const [w, h, ya] of [[4000, 3000, true], [3000, 4000, true], [3968, 2976, true], [4032, 3024, true], [3900, 3000, false], [2000, 1500, false], [4000, 2250, false]] as const) expect(!!pratinjauPenuh(m(w, h)), `${w}x${h}`).toBe(ya);
    expect(pratinjauPenuh(m(4000, 3000, 'jpeg-xl'))).toBeNull();
  });

  it('terpotong dan palsu menjadi pesan yang jelas; galat yang bukan soal file diteruskan', async () => {
    const b = dng({ w: 96, h: 64, warna: warna(96, 64) }), r = await FlashRaw.open(b.subarray(0, b.length - 5000));
    const e = await r.decode({ output: 'rgba8', corruptionPolicy: 'strict' }).then(() => null, (x: Error) => x);
    expect(galatDng(e).message).toContain('terpotong');
    const palsu = await FlashRaw.open(b.subarray(0, 200)).then(() => null, (x: Error) => x);
    expect(galatDng(palsu).message).toMatch(/terpotong|rusak/);
    expect(galatDng({ kind: 'UnsupportedCompression' }).message).toContain('belum didukung');
    expect(galatDng({ kind: 'OutOfMemory' }).message).toContain('tidak sanggup');
    expect(galatDng({ kind: 'NotAvailable' }).message).toContain('gagal dimuat');
  });

  it('batas di registry sama dengan yang dipakai tool', () => {
    expect(TOOLS.find((t) => t.id === 'dngjpg')!.accept).toEqual({ kinds: ['dng'], maxFiles: BATAS_DNG.file, maxFileBytes: BATAS_DNG.perFile, maxTotalBytes: BATAS_DNG.total });
  });
});
