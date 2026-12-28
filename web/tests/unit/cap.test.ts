/* Nomor halaman, watermark, dan Kunci PDF. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PDFDocument, PDFName, decodePDFRawStream, type PDFRawStream } from '@cantoo/pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it } from 'vitest';
import { kunciPdf } from '@/lib/tools/gabung/kunci';
import { periksaPdf } from '@/lib/tools/gabung/pdf';
import { masalahSandi } from '@/lib/tools/gabung/sandi-baru';
import { capPdf, letakNomor, letakTanda, tampak } from '@/lib/tools/nomor/cap';
import { hurufAsing, tulisNomor, type OpsiNomor, type OpsiTanda } from '@/lib/tools/nomor/teks';
import { formulir, pdf, polos } from '../contoh/pdf';

const byte = (b: Buffer) => new Uint8Array(b) as Uint8Array<ArrayBuffer>;
const isi = async (b: Blob) => new Uint8Array(await b.arrayBuffer()) as Uint8Array<ArrayBuffer>;
const NO: OpsiNomor = { posisi: 'bawah-tengah', format: 'angka', mulai: 1, lewati: false, ukuran: 'sedang', warna: '#111827' };
const TANDA: OpsiTanda = { teks: 'RAHASIA', letak: 'miring', ukuran: 'sedang', warna: '#DC2626', pekat: 0.2 };

describe('tulisan nomor', () => {
  it('format, mulai dari, dan lewati halaman pertama', () => {
    const t = (format: string, mulai = 1, lewati = false) => [0, 1, 2].map((i) => tulisNomor(i, 3, { format, mulai, lewati }));
    expect(t('angka')).toEqual(['1', '2', '3']);
    expect(t('strip', 5)).toEqual(['- 5 -', '- 6 -', '- 7 -']);
    expect(t('dari')).toEqual(['Halaman 1 dari 3', 'Halaman 2 dari 3', 'Halaman 3 dari 3']);
    expect(t('garis', 1, true)).toEqual(['', '1 / 2', '2 / 2']);
    expect(t('hal', 10, true)).toEqual(['', 'Halaman 10', 'Halaman 11']);
  });
  it('huruf di luar font bawaan disebut, tidak dihapus diam-diam', () => {
    expect(hurufAsing('Contoh: "Résumé" – 50% €')).toEqual([]);
    expect(hurufAsing('印章 ok 😀')).toEqual(['印', '章', '😀']);
  });
});

describe('letak menurut halaman yang terlihat', () => {
  const titik = (m: number[], x: number, y: number) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  it('putaran, CropBox, UserUnit, dan kotak terbalik', () => {
    // sudut kiri bawah yang terlihat, dalam koordinat PDF
    for (const [putar, w, h, kiriBawah, kananAtas] of [[0, 200, 100, [10, 20], [210, 120]], [90, 100, 200, [210, 20], [10, 120]], [180, 200, 100, [210, 120], [10, 20]], [270, 100, 200, [10, 120], [210, 20]], [-90, 100, 200, [10, 120], [210, 20]]] as const) {
      const T = tampak([0, 0, 300, 400], [10, 20, 210, 120], putar, 1);
      expect([T.w, T.h], String(putar)).toEqual([w, h]);
      expect(titik(T.m, 0, 0)).toEqual(kiriBawah);
      expect(titik(T.m, w, h)).toEqual(kananAtas);
    }
    const U = tampak([0, 0, 100, 100], null, 0, 2);
    expect([U.w, titik(U.m, 200, 200)]).toEqual([200, [100, 100]]);
    expect(tampak([300, 400, 0, 0], [-50, -50, 900, 900], 0, 1)).toMatchObject({ w: 300, h: 400 });
    expect(tampak([0, 0, 300, 400], [500, 500, 600, 600], 0, 1)).toMatchObject({ w: 300, h: 400 });
  });
  it('nomor dan watermark selalu di dalam halaman', () => {
    for (const [w, h] of [[595, 842], [842, 595], [60, 40], [3000, 200]] as const) {
      const T = tampak([0, 0, w, h], null, 0, 1);
      for (const posisi of ['atas-kiri', 'atas-kanan', 'bawah-tengah', 'bawah-kanan'] as const) {
        const [x, y, s] = letakNomor(T, { posisi, ukuran: 'besar' }, 7);
        expect(x >= 0 && y >= 0 && x + 7 * s <= w + 0.01 && y + 0.72 * s <= h, `${w}x${h} ${posisi}`).toBe(true);
      }
      for (const letak of ['miring', 'mendatar'] as const) {
        const P = letakTanda(T, { letak, ukuran: 'besar' }, 6, 0.72), c = Math.cos(P.sudut), n = Math.sin(P.sudut);
        expect(P.s * (6 * c + 0.72 * n) <= w && P.s * (6 * n + 0.72 * c) <= h, `${w}x${h} ${letak}`).toBe(true);
      }
      const B = letakTanda(T, { letak: 'berulang', ukuran: 'kecil' }, 1, 0.72);
      expect(B.titik.length).toBeGreaterThan(3);
      expect(B.titik.length).toBeLessThan(700);
    }
  });
});

describe('mesin nomor dan watermark', () => {
  it('isi asli tetap ada dan dibungkus, meskipun meninggalkan posisi yang kacau', async () => {
    const asal = pdf([{ teks: 'SATU', isi: '\nq 5 0 0 5 900 900 cm 1 0 0 rg' }, { teks: 'DUA', putar: 90, crop: [50, 50, 250, 350] }]);
    const h = await capPdf(byte(asal), 'lap.pdf', { nomor: NO, tanda: TANDA }, null);
    expect(h).toMatchObject({ nama: 'lap-bertanda.pdf', halaman: 2 });
    const d = await PDFDocument.load(await isi(h.blob));
    for (const [i, t] of ['SATU', 'DUA'].entries()) {
      const p = d.getPage(i).node, baru = Buffer.from(decodePDFRawStream(p.lookup(PDFName.of('Contents')) as PDFRawStream).decode()).toString('latin1');
      expect(baru.startsWith('q /Asli Do Q\n')).toBe(true);
      const asli = p.Resources()!.lookup(PDFName.of('XObject')) as unknown as { lookup: (n: PDFName) => PDFRawStream };
      expect(Buffer.from(decodePDFRawStream(asli.lookup(PDFName.of('Asli'))).decode()).toString('latin1')).toContain(t);
    }
    expect(d.getPage(1).getRotation().angle).toBe(90);
    expect(d.getPage(1).getCropBox()).toMatchObject({ x: 50, y: 50, width: 200, height: 300 });
  });
  it('dibaca pdf.js: nomor tegak di tempat yang benar di halaman berputar, ber-CropBox, dan dengan isi yang kacau', async () => {
    const hal = [0, 90, 180, 270].flatMap((putar) => [{ teks: 'x', putar }, { teks: 'x', putar, crop: [40, 60, 240, 360], isi: '\nq 3 0 0 3 70 90 cm 0 1 -1 0 5 5 cm' }]);
    for (const posisi of ['atas-kiri', 'bawah-kanan'] as const) {
      const h = await capPdf(byte(pdf(hal)), 'a.pdf', { nomor: { ...NO, posisi, format: 'strip' }, tanda: null }, null), d = await getDocument({ data: await isi(h.blob), verbosity: 0 }).promise;
      for (let i = 1; i <= hal.length; i++) {
        const p = await d.getPage(i), v = p.getViewport({ scale: 1 }), t = (await p.getTextContent()).items.find((x) => 'str' in x && x.str === `- ${i} -`) as { transform: number[]; width: number };
        const [a, b, c, e, x, y] = t.transform, [X, Y] = v.convertToViewportPoint(x, y), [X2, Y2] = v.convertToViewportPoint(x + a, y + b), [X3, Y3] = v.convertToViewportPoint(x + c, y + e);
        expect([Math.round(X2 - X), Math.round(Y2 - Y), Math.round(X3 - X), Math.round(Y3 - Y)], `hal ${i} tegak`).toEqual([11, 0, 0, -11]);
        if (posisi === 'atas-kiri') expect(X > 5 && X < 30 && Y > 10 && Y < 45, `hal ${i}: ${X}, ${Y}`).toBe(true);
        else expect(X > v.width / 2 && X + t.width < v.width - 5 && Y > v.height - 30 && Y < v.height - 5, `hal ${i}: ${X}, ${Y} di ${v.width} x ${v.height}`).toBe(true);
      }
    }
  });
  it('huruf yang tidak bisa ditulis ditolak dengan menyebutnya', async () => {
    await expect(capPdf(byte(polos('A')), 'a.pdf', { nomor: null, tanda: { ...TANDA, teks: 'cap 印' } }, null)).rejects.toThrow('Huruf 印');
  });
  it('halaman tanpa isi tetap mendapat nomor', async () => {
    const d = await PDFDocument.create();
    d.addPage([200, 300]);
    expect((await capPdf((await d.save()) as Uint8Array<ArrayBuffer>, 'k.pdf', { nomor: NO, tanda: null }, null)).nama).toBe('k-bernomor.pdf');
  });
});

describe('Kunci PDF', () => {
  it('sandi baru: panjang, huruf, dan ulangannya', () => {
    expect(masalahSandi('', '')).toBe('');
    expect(masalahSandi('pendek', '')).toMatch(/Minimal 8/);
    expect(masalahSandi('rahasia é 1', '')).toMatch(/tanda baca biasa/);
    expect(masalahSandi(' delapanhuruf', '')).toMatch(/spasi/);
    expect(masalahSandi('delapan8', 'delapan9')).toMatch(/belum sama/);
    expect(masalahSandi('delapan8', 'delapan8')).toBe('');
  });
  it('AES-256 revisi 6, terbuka hanya dengan sandinya, dan isinya utuh', async () => {
    const { blob, halaman } = await kunciPdf(byte(polos('A', 3)), 'Rahasia 123'), b = await isi(blob), s = Buffer.from(b).toString('latin1');
    expect(halaman).toBe(3);
    expect(s).toMatch(/\/CFM\s*\/AESV3/);
    expect(s).toMatch(/\/V 5\b/);
    expect(s).toMatch(/\/R 6\b/);
    expect(s).not.toMatch(/RC4|AESV2|A 1\)/);
    expect((await periksaPdf(b)).minta).toBe('sandi');
    for (const x of ['rahasia 123', 'Rahasia 12', '']) expect((await periksaPdf(b, x || undefined)).minta).toBeTruthy();
    expect((await periksaPdf(b, 'Rahasia 123')).halaman).toBe(3);
  });
  it('dua kali mengunci menghasilkan kunci yang berbeda', async () => {
    const [a, b] = await Promise.all([1, 2].map(async () => Buffer.from(await isi((await kunciPdf(byte(polos('A')), 'Rahasia 123')).blob)).toString('latin1').match(/\/UE\s*[<(](.{20})/s)?.[1]));
    expect(a).toBeTruthy();
    expect(a).not.toBe(b);
  });
  it('formulir tetap bisa diisi, dan PDF yang dibatasi pemiliknya tetap ditolak', async () => {
    const F = byte(formulir());
    expect((await periksaPdf(F, undefined, true)).catatan).toEqual([]);
    expect((await kunciPdf(F, 'Rahasia 123')).halaman).toBeGreaterThan(0);
    await expect(periksaPdf(byte(readFileSync(path.join(__dirname, '../contoh/sandi/batas-tanpa-sandi.pdf'))), undefined, true)).rejects.toThrow(/pemilik|dibatasi/i);
  });
});
