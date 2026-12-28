/* Atur PDF: susunan halaman, riwayat, pembagian file, dan mesinnya. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PDFDocument } from '@cantoo/pdf-lib';
import { describe, expect, it } from 'vitest';
import { awal, bagiRentang, bagiSatuan, bagiTiap, hapusHal, mulai, pindahHal, putarHal, riwayat, sebutHalaman } from '@/lib/tools/atur/halaman';
import { cekUkuran, namaHalaman } from '@/lib/tools/atur/ke-gambar';
import { aturPdf, jenisPdf } from '@/lib/tools/atur/pdf';
import { BATAS_SATU_PDF } from '@/lib/tools/gambar/batas';
import { TOOLS } from '@/lib/tools/registry';
import { bertaut, formulir, pdf, polos } from '../contoh/pdf';

const n = (L: { n: number }[]) => L.map((h) => h.n);
const byte = (b: Buffer) => new Uint8Array(b) as Uint8Array<ArrayBuffer>;
const S = (...i: number[]) => new Set(i);

describe('susunan halaman', () => {
  it('putar, hapus, dan pindah tidak mengubah daftar lama', () => {
    const L = awal(5);
    expect(n(L)).toEqual([0, 1, 2, 3, 4]);
    const P = putarHal(L, S(1, 3), 270);
    expect(P.map((h) => h.putar)).toEqual([0, 270, 0, 270, 0]);
    expect(putarHal(P, S(1), 90)[1].putar).toBe(0);
    expect(L.every((h) => h.putar === 0)).toBe(true);
    expect(n(hapusHal(L, S(0, 4)))).toEqual([1, 2, 3]);
  });
  it('memindahkan beberapa halaman sekaligus menjaga urutannya', () => {
    const L = awal(6);
    expect(n(pindahHal(L, S(4, 5), 0))).toEqual([4, 5, 0, 1, 2, 3]);
    expect(n(pindahHal(L, S(0, 2), 6))).toEqual([1, 3, 4, 5, 0, 2]);
    expect(n(pindahHal(L, S(1), 3))).toEqual([0, 2, 1, 3, 4, 5]);
    expect(n(pindahHal(L, S(1), 2))).toEqual(n(L));
  });
  it('Urungkan dan Ulangi; perubahan baru membuang yang bisa diulangi', () => {
    let R = mulai([1]);
    R = riwayat.ubah(R, [2]); R = riwayat.ubah(R, [3]);
    R = riwayat.urung(R);
    expect(R.kini).toEqual([2]);
    expect(riwayat.ulang(R).kini).toEqual([3]);
    R = riwayat.ubah(R, [9]);
    expect(riwayat.ulang(R)).toBe(R);
    R = riwayat.urung(riwayat.urung(R));
    expect(R.kini).toEqual([1]);
    expect(riwayat.urung(R)).toBe(R);
    let B = mulai(0);
    for (let i = 1; i <= 300; i++) B = riwayat.ubah(B, i);
    expect(B.lalu.length).toBeLessThanOrEqual(100);
  });
  it('pembagian file: tiap N, satuan, dan rentang', () => {
    const L = awal(7);
    expect(bagiTiap(L, 3).map(n)).toEqual([[0, 1, 2], [3, 4, 5], [6]]);
    expect(bagiSatuan(L)).toHaveLength(7);
    expect(bagiRentang(L, '1-3, 5, 7-6').galat).toMatch(/terbalik/);
    expect(bagiRentang(L, '1-3, 5')).toEqual({ galat: '', bagian: [[L[0], L[1], L[2]], [L[4]]] });
    expect(bagiRentang(L, '1-3, 2-4').galat).toMatch(/dua kali/);
    expect(bagiRentang(L, '').galat).not.toBe('');
    expect(bagiRentang(L, '9').galat).toMatch(/tidak ada/);
  });
  it('nama bagian menyebut nomor halaman asal', () => {
    expect(sebutHalaman([{ n: 0, putar: 0 }, { n: 1, putar: 0 }, { n: 2, putar: 0 }])).toBe('1-3');
    expect(sebutHalaman([{ n: 4, putar: 0 }])).toBe('5');
    expect(sebutHalaman([{ n: 4, putar: 0 }, { n: 1, putar: 0 }])).toBe('5,2');
  });
});

it('batas satu PDF sama di registry', () => {
  const { file, perFile, total } = BATAS_SATU_PDF;
  for (const id of ['aturpdf', 'pdfgambar', 'kecilpdf', 'nomorpdf', 'kuncipdf']) expect(TOOLS.find((t) => t.id === id)!.accept).toEqual({ kinds: ['pdf'], maxFiles: file, maxFileBytes: perFile, maxTotalBytes: total });
});
it('nama gambar halaman berurutan, dan halaman yang terlalu besar ditolak dengan ukurannya', () => {
  expect([0, 9, 119].map((n) => namaHalaman('a', n, 120, 'jpg'))).toEqual(['a-hal-001.jpg', 'a-hal-010.jpg', 'a-hal-120.jpg']);
  expect(() => cekUkuran(4961, 7016, 600)).not.toThrow();
  expect(() => cekUkuran(7016, 9921, 600)).toThrow(/7\.016 x 9\.921 px.*50 MP.*dpi yang lebih kecil/);
});

describe('mesin Atur PDF', () => {
  const urai = async (b: Blob) => { const d = await PDFDocument.load(await b.arrayBuffer()); return d.getPages().map((p) => ({ w: p.getWidth(), putar: p.getRotation().angle })); };
  it('urutan dan putaran ditambahkan pada putaran asli', async () => {
    const asal = pdf([{ teks: 'A', kotak: [0, 0, 100, 200] }, { teks: 'B', kotak: [0, 0, 110, 200], putar: 90 }, { teks: 'C', kotak: [0, 0, 120, 200], putar: 270 }]);
    const [h] = await aturPdf(byte(asal), 'x.pdf', [[{ n: 2, putar: 90 }, { n: 1, putar: 90 }, { n: 0, putar: 0 }]]);
    expect(await urai(h.blob)).toEqual([{ w: 120, putar: 0 }, { w: 110, putar: 180 }, { w: 100, putar: 0 }]);
    expect(h).toMatchObject({ nama: 'x-diatur.pdf', halaman: 3 });
  });
  it('banyak file: setiap halaman di file yang benar, tautan antarhalaman yang terpisah dibuang, dan skrip hilang', async () => {
    const H = await aturPdf(byte(bertaut()), 'buku.pdf', [[{ n: 0, putar: 0 }], [{ n: 1, putar: 0 }, { n: 2, putar: 0 }]]);
    expect(H.map((h) => [h.nama, h.halaman])).toEqual([['buku-hal-1.pdf', 1], ['buku-hal-2-3.pdf', 2]]);
    for (const h of H) expect(Buffer.from(await h.blob.arrayBuffer()).toString('latin1')).not.toMatch(/SKRIP|JavaScript|Launch/);
  });
  it('halaman yang sama di dua file tetap utuh', async () => {
    const [a, b] = await aturPdf(byte(formulir()), 'f.pdf', [[{ n: 0, putar: 0 }], [{ n: 0, putar: 90 }]]);
    expect(Math.abs(a.blob.size - b.blob.size)).toBeLessThan(200);
    expect((await urai(b.blob))[0].putar).toBe(90);
  });
  it('nama kembar diberi nomor', async () => {
    const H = await aturPdf(byte(polos('A', 1)), 'a.pdf', [[{ n: 0, putar: 0 }], [{ n: 0, putar: 0 }]]);
    expect(H.map((h) => h.nama)).toEqual(['a-hal-1.pdf', 'a-hal-1 (2).pdf']);
  });
  it('bukan PDF ditolak dengan arahan', () => {
    expect(() => jenisPdf(byte(readFileSync(path.resolve(import.meta.dirname, '../../src/app/icon.svg'))))).toThrow(/bukan PDF/);
    expect(() => jenisPdf(Uint8Array.of(0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1))).toThrow(/Gambar ke PDF/);
    expect(() => jenisPdf(new Uint8Array(0))).toThrow(/0 byte|kosong/);
    expect(() => jenisPdf(byte(polos('A')))).not.toThrow();
  });
});
