/* Sertifikat Massal: membaca daftar, menebak kolom, memeriksa baris, dan hasil yang sama dengan sertifikat satuan. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PDFArray, PDFDocument, PDFName, PDFRawStream, decodePDFRawStream } from '@cantoo/pdf-lib';
import { describe, expect, it } from 'vitest';
import { fresh, layout } from '@/lib/documents/state';
import type { DocState } from '@/lib/documents/types';
import { renderPdfBuffer } from '@/lib/engine/pdf';
import { BATAS_TABEL } from '@/lib/tools/gambar/batas';
import { GalatFile } from '@/lib/tools/gambar/jenis';
import { bacaTabel, bacaTempel } from '@/lib/tools/massal/baca';
import { buatMassal } from '@/lib/tools/massal/buat';
import { hurufAsing, rapikan, susun } from '@/lib/tools/massal/susun';
import { EDITOR, TANPA, terkaPeta, URUT, type Peta, type Tabel } from '@/lib/tools/massal/tabel';
import { getToolBySlug } from '@/lib/tools/registry';
import { ambilZip, bukaZip } from '@/lib/tools/zip/zip';
import { lembarMentah, xlsx } from '../contoh/xlsx';
import { zip } from '../contoh/zip';

const PETA_KOSONG: Peta = { nama: 0, nomor: URUT, sebagai: EDITOR, ket: EDITOR };
const file = (s: string | Uint8Array) => new Blob([s as BlobPart]);
const font = async (f: string, w: number) => readFileSync(path.resolve(import.meta.dirname, `../../public/fonts/doc/${f}-${w}.ttf`)).toString('base64');
const S = (data = {}): DocState => { const s = fresh('sertifikat', true); return { ...s, data: { ...s.data, biz: 'Panitia', no: '009/P/2027', as: 'Peserta', desc: 'pelatihan', ...data } }; };
const T = (sel: string[][], judul = false): Tabel => ({ sel, no: sel.map((_, i) => i + 1), judul, lebih: [] });

describe('membaca daftar', () => {
  it('tempelan: satu nama per baris, gelar berkoma tetap satu nama, dan nomor barisnya asli', async () => {
    const t = await bacaTempel('Budi Santoso, S.Pd.\r\n\r\n  Siti Aminah \nIr. H. Joko, M.T.\n');
    expect(t).toMatchObject({ sel: [['Budi Santoso, S.Pd.'], ['Siti Aminah'], ['Ir. H. Joko, M.T.']], no: [1, 3, 4], judul: false });
    expect(terkaPeta(t).nama).toBe(0);
  });
  it('tempelan dari Excel (tab), dengan judul, tanda kutip di nama, dan CSV yang ditempel utuh', async () => {
    const t = await bacaTempel('No\tNama Lengkap\tNomor Sertifikat\n1\tAni\tA-1\n2\tBudi\tA-2');
    expect(t.judul).toBe(true);
    expect(terkaPeta(t)).toEqual({ nama: 1, nomor: 2, sebagai: EDITOR, ket: EDITOR });
    expect((await bacaTempel('"Budi" Santoso\nAni')).sel).toEqual([['"Budi" Santoso'], ['Ani']]);
    expect((await bacaTempel('Nama,Sebagai\n"Budi, S.Pd.",Juara 1')).sel).toEqual([['Nama', 'Sebagai'], ['Budi, S.Pd.', 'Juara 1']]);
    await expect(bacaTempel(' \n\n')).rejects.toBeInstanceOf(GalatFile);
  });
  it('CSV: pemisah, pengodean, kolom kosong, dan sel berlebih', async () => {
    expect((await bacaTabel(file('\ufeffNama;Nomor\r\nAni;1\r\nBudi;2\r\n'))).sel).toEqual([['Nama', 'Nomor'], ['Ani', '1'], ['Budi', '2']]);
    expect((await bacaTabel(file('Nama,,Sebagai\nAni,,Juri'))).sel).toEqual([['Nama', 'Sebagai'], ['Ani', 'Juri']]);
    expect((await bacaTabel(file('Budi Santoso, S.Pd.\nAni Lestari, M.Pd.\nJoko'))).sel).toEqual([['Budi Santoso, S.Pd.'], ['Ani Lestari, M.Pd.'], ['Joko']]);
    expect((await bacaTabel(file(Uint8Array.from([...'Nama\nJos'].map((c) => c.charCodeAt(0)).concat(0xe9))))).sel[1]).toEqual(['José']);
    expect((await bacaTabel(file(new Uint8Array([0xff, 0xfe, ...Buffer.from('Nama\tNomor\nAni\t7', 'utf16le')])))).sel[1]).toEqual(['Ani', '7']);
    expect((await bacaTabel(file('Nama,Nomor\nAni,1\nBudi, S.Pd.,2\nCici,3'))).lebih).toEqual([2]);
  });
  it('CSV yang meragukan ditolak dengan alasan', async () => {
    for (const [isi, pesan] of [
      ['Nama,Nomor\n"Ani,1\nBudi,2', /Tanda kutip/], ['', /kosong/], [' \n ', /Tidak ada isinya/], ['%PDF-1.7', /bukan CSV/], ['a\0b', /bukan CSV/],
      ['<html><table><tr><td>Ani', /halaman web/], ['\xd0\xcf\x11\xe0abcd', /Excel lama/], ['Nama\n' + 'Ani\n'.repeat(501), /501 baris/],
    ] as const) await expect(bacaTabel(file(Uint8Array.from([...isi], (c) => c.charCodeAt(0)))), isi.slice(0, 20)).rejects.toThrow(pesan);
    expect((await bacaTabel(file('Nama\n' + 'Ani\n'.repeat(500)))).sel).toHaveLength(501);
  });
  it('Excel: angka, tanggal, baris kosong di awal, dan lembar kedua', async () => {
    const t = await bacaTabel(file(xlsx({ 'Daftar & Nama': [[], [], ['Nama', 'Nomor', 'Keterangan'], ['Ani', 1234567890123, 46045], [null, null, null], ['Budi', 0.5, 'x']], Lain: [['y']] }, { tanggal: [[3, 2]] })));
    expect(t.sel).toEqual([['Nama', 'Nomor', 'Keterangan'], ['Ani', '1234567890123', '23 Januari 2026'], ['Budi', '0,5', 'x']]);
    expect(t.no).toEqual([3, 4, 6]);
    expect(t.catatan[0]).toContain('Daftar & Nama');
  });
  it('Excel: bukan xlsx, terlalu luas, terlalu besar, dan rusak ditolak cepat', async () => {
    const m = (mentah: string, lain = {}) => xlsx({ A: [] }, { mentah, lain }), t = performance.now();
    for (const [isi, pesan] of [
      [zip([{ nama: 'a.txt', isi: 'a' }]), /bukan CSV/], [zip([{ nama: 'content.xml', isi: 'a' }]), /OpenDocument/], [xlsx({ A: [[]] }), /tidak ada isinya/],
      [m(lembarMentah('<row r="1048576"><c r="XFD1048576" t="inlineStr"><is><t>a</t></is></c></row>')), /terlalu luas/],
      [m(lembarMentah(''), { 'xl/media/a.xml': new Uint8Array(51 * 1024 ** 2) }), /50 MB|membengkak/], [m('<worksheet><sheetData><row'), /rusak|tidak ada isinya/],
    ] as const) await expect(bacaTabel(file(isi))).rejects.toThrow(pesan);
    expect(performance.now() - t).toBeLessThan(5000);
  });
});

it('batas di registry sama dengan yang dipakai tool', () => {
  expect(getToolBySlug('sertifikat-massal')!.accept).toMatchObject({ maxFiles: BATAS_TABEL.file, maxFileBytes: BATAS_TABEL.perFile, maxTotalBytes: BATAS_TABEL.total });
});

describe('memeriksa baris', () => {
  it('nama Indonesia, gelar, dan huruf beraksen lolos; huruf asing disebut, bukan dihapus', () => {
    expect(hurufAsing('Dr. H. Ma’ruf Al-Amin, S.Pd.I., M.Si. “José” & Zoë', ['playfair', 'jakarta', 'inter', 'lora'])).toEqual([]);
    expect(hurufAsing('Nguyễn 李明 😀李', ['playfair'])).toEqual(['ễ', '李', '明', '😀']);
    expect(rapikan(' Jose\u0301\u00a0 \u200bA\ufeff ')).toBe('José A');
  });
  it('semua masalah tampil sekaligus, dan nomor urut hanya diberikan ke yang dibuat', () => {
    const r = susun(T([['Nama', 'Ket'], ['Ani', 'a'], ['محمد', 'b'], ['', 'c'], ['x'.repeat(61), 'd'], ['ANI', ''], ['Budi', 'f']], true), true, { ...PETA_KOSONG, ket: 1 }, S());
    expect(r.buruk.map((b) => [b.baris, b.pesan.length])).toEqual([[3, 1], [4, 1], [5, 1]]);
    expect(r.buruk[0].pesan[0]).toContain('م');
    expect(r.tanya).toEqual([{ baris: 2, nama: 'Ani', pesan: ['Nama sama dengan baris 6.'] }, { baris: 6, nama: 'ANI', pesan: ['Nama sama dengan baris 2.', 'Keterangan kosong.'] }]);
    expect(r.orang.map((o) => [o.name, o.no, o.as, o.desc])).toEqual([['Ani', '009/P/2027', 'Peserta', 'a'], ['ANI', '010/P/2027', 'Peserta', ''], ['Budi', '011/P/2027', 'Peserta', 'f']]);
    expect(r.umum).toEqual([]);
  });
  it('nomor dari kolom, tanpa nomor, dan isian editor yang belum lengkap', () => {
    const t = T([['Ani', '7'], ['Budi', '7'], ['Cici', '']]);
    expect(susun(t, false, { ...PETA_KOSONG, nomor: 1 }, S()).tanya.map((x) => x.pesan)).toEqual([['Nomor sama dengan baris 2.'], ['Nomor sama dengan baris 1.'], ['Nomor kosong.']]);
    expect(susun(t, false, { ...PETA_KOSONG, nomor: TANPA }, S()).orang.map((o) => o.no)).toEqual(['', '', '']);
    expect(susun(t, false, { ...PETA_KOSONG, nomor: URUT }, S({ no: 'A' })).orang.map((o) => o.no)).toEqual(['', '', '']);
    expect(susun(t, false, PETA_KOSONG, S({ biz: '' })).umum).toEqual(['Nama penyelenggara belum diisi.']);
    expect(susun(t, false, PETA_KOSONG, S({ biz: 'Panitia 😀' })).umum[0]).toContain('😀');
  });
  it('data contoh di editor disebut, kecuali kolom yang diganti per orang', () => {
    const r = susun(T([['Ani', 'Juri']]), false, { ...PETA_KOSONG, sebagai: 1 }, fresh('sertifikat'));
    expect(r.contoh).toContain('Nama penyelenggara');
    expect(r.contoh).not.toContain('Nama penerima');
    expect(r.contoh).not.toContain('Diberikan sebagai');
  });
});

const isiHalaman = async (b: Uint8Array) => {
  const d = await PDFDocument.load(b);
  return d.getPages().map((p) => {
    const c = p.node.get(PDFName.of('Contents')), L = c instanceof PDFArray ? c.asArray() : [c!];
    return L.map((r) => Buffer.from(decodePDFRawStream(d.context.lookup(r) as PDFRawStream).decode()).toString('latin1')).join('\n');
  });
};
describe('hasil', () => {
  const orang = susun(T([['Ani Lestari'], ['Budi Santoso, S.Pd.'], ['Budi Santoso, S.Pd.']]), false, PETA_KOSONG, S()).orang;
  for (const tpl of ['elegant', 'modern', 'classic'])
    it(`${tpl}: tiap halaman dan tiap PDF di ZIP sama dengan sertifikat satuan`, async () => {
      const s = { ...S(), tpl }, satuan = await Promise.all(orang.map(async (o) => new Uint8Array(await renderPdfBuffer(layout('sertifikat', { ...s, data: { ...s.data, ...o } }), 'x', font))));
      const z = (await buatMassal(s, orang, 'zip', undefined, font)).blob, E = await bukaZip(z);
      expect(E.map((x) => x.nama)).toEqual(['Sertifikat Ani Lestari.pdf', 'Sertifikat Budi Santoso- S.Pd..pdf', 'Sertifikat Budi Santoso- S.Pd. (2).pdf']);
      for (const [i, x] of E.entries()) expect(await isiHalaman(new Uint8Array(await (await ambilZip(z, x)).arrayBuffer()))).toEqual(await isiHalaman(satuan[i]));
      const satu = await isiHalaman(new Uint8Array(await (await buatMassal(s, orang, 'pdf', undefined, font)).blob.arrayBuffer()));
      expect(satu).toHaveLength(3);
      // satu PDF memakai satu urutan font bersama; halaman pertamanya sama persis
      expect(satu[0]).toBe((await isiHalaman(satuan[0]))[0]);
    });
  it('ZIP yang akan melebihi 50 MB ditolak sebelum semuanya dibuat', async () => {
    const logo = { src: 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 0, 100, 0, 100, 3, 1, 0x11, 0, 2, 0x11, 1, 3, 0x11, 1]), Buffer.alloc(400000, 7)]).toString('base64'), w: 100, h: 100 };
    let n = 0;
    await expect(buatMassal(S({ logo }), Array(200).fill(orang[0]), 'zip', () => n++, font)).rejects.toThrow(/50 MB/);
    expect(n).toBe(1);
  });
});
