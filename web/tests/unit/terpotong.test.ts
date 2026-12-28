/* Setiap jenis file yang diterima tool: utuh dibaca, terpotong di 20%, 50%, 95%, dan kurang satu byte ditolak dengan pesan yang jelas. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { init } from 'flashraw';
import { beforeAll, describe, expect, it } from 'vitest';
import { bukaPdf, periksaPdf } from '@/lib/tools/gabung/pdf';
import { bacaHeic } from '@/lib/tools/gambar/heic';
import { bacaTabel } from '@/lib/tools/massal/baca';
import { ambilZip, bukaZip } from '@/lib/tools/zip/zip';
import { GalatFile, type Byte } from '@/lib/tools/gambar/jenis';
import { bacaGambar } from '@/lib/tools/gambar/periksa';
import { gambarDng } from '@/lib/tools/gambar/sumber';
import { fresh, layout } from '@/lib/documents/state';
import { renderPdfBuffer } from '@/lib/engine/pdf';
import { dng } from '../contoh/dng';
import { jpg, png, sudut } from '../contoh/gambar';
import { formulir, polos } from '../contoh/pdf';
import { xlsx } from '../contoh/xlsx';
import { zip } from '../contoh/zip';

const W = 96, H = 64, warna = sudut(W, H), foto = { jpg: jpg({ w: W, h: H, warna }), w: W, h: H };
const berkas = (n: string) => readFileSync(path.resolve(import.meta.dirname, '../contoh', n));
const kotakWebp = (t: string, d: Buffer) => { const n = Buffer.alloc(4); n.writeUInt32LE(d.length); return Buffer.concat([Buffer.from(t), n, d, Buffer.alloc(d.length & 1)]); };
const webp = () => { const d = Buffer.alloc(900, 3); d.writeUInt16LE(W, 6); d.writeUInt16LE(H, 8); const isi = kotakWebp('VP8 ', d), n = Buffer.alloc(4); n.writeUInt32LE(isi.length + 4); return Buffer.concat([Buffer.from('RIFF'), n, Buffer.from('WEBP'), isi]); };
beforeAll(() => init({ threads: false }));

const gambar = (b: Byte) => bacaGambar(b);
/** Angka terakhir: byte penutup yang boleh hilang tanpa mengurangi isi (baris baru sesudah penanda akhir PDF). */
const JENIS: [string, () => Buffer | Promise<Buffer>, (b: Byte) => unknown, number?][] = [
  ['JPG', () => foto.jpg, gambar], ['JPG progresif', () => jpg({ w: W, h: H, warna, progresif: true, gps: true }), gambar],
  ['PNG', () => png({ w: W, h: H, titik: warna }), gambar], ['WebP', webp, gambar],
  ['HEIC', () => berkas('heic/arah-6.heic'), bacaHeic], ['HEIC berpetak', () => berkas('heic/petak.heic'), bacaHeic],
  ['DNG', () => dng({ w: W, h: H, warna }), (b) => gambarDng(b)], ['DNG, warna kamera', () => dng({ w: W, h: H, warna, pratinjau: foto }), (b) => gambarDng(b, true)],
  ['PDF', () => polos('Halaman', 6), bukaPdf, 1], ['PDF berformulir', () => formulir(), periksaPdf, 1], ['PDF Praktisin', async () => Buffer.from(await renderPdfBuffer(layout('invoice', fresh('invoice')), 'uji', async (f, w) => readFileSync(path.resolve(import.meta.dirname, `../../public/fonts/doc/${f}-${w}.ttf`)).toString('base64'))), bukaPdf, 1],
  ['PDF bersandi', () => berkas('sandi/aes-256.pdf'), periksaPdf, 1], ['PDF padat bersandi', () => berkas('sandi/aes-256-padat.pdf'), periksaPdf, 1],
  ['Excel', () => xlsx({ A: [['Nama'], ['Ani'], ['Budi']] }), (b) => bacaTabel(new Blob([b]))],
  ['ZIP', () => zip([{ nama: 'a.txt', isi: 'isi '.repeat(300) }, { nama: 'b.bin', isi: Buffer.alloc(700, 5), cara: 0 }]), async (b) => { const f = new Blob([b]); for (const x of await bukaZip(f)) await ambilZip(f, x); }],
];

describe.each(JENIS)('%s', (_, buat, baca, ekor = 0) => {
  it('utuh dibaca, terpotong ditolak', async () => {
    const b = new Uint8Array(await buat());
    await baca(b.slice());
    for (const n of [0.2, 0.5, 0.95].map((p) => Math.floor(b.length * p)).concat(b.length - 1 - ekor)) {
      const e = await Promise.resolve().then(() => baca(b.slice(0, n))).then(() => null, (x: Error) => x);
      expect(e, `${n} dari ${b.length}`).toBeInstanceOf(GalatFile);
      expect(e!.message, `${n} dari ${b.length}`).toMatch(/terpotong|rusak/);
    }
  });
});
