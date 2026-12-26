/* Gabung PDF: rentang halaman, nama hasil, jenis file, sandi, batasan pemilik, formulir, dan isi hasil yang dibuka kembali. */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, PDFRef, type PDFObject } from '@cantoo/pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it } from 'vitest';
import { jpg, png, sudut } from '../contoh/gambar';
import { aliran, berlapis, bertaut, formulir, nomorHal, pdf, polos, rakit } from '../contoh/pdf';
import { BATAS_GABUNG, terima } from '@/lib/tools/gambar/batas';
import { bacaRentang } from '@/lib/tools/gabung/halaman';
import { namaGabungan } from '@/lib/tools/gabung/nama';
import { jenisGabung } from '@/lib/tools/gabung/jenis';
import { bukaPdf, gabungan, periksaPdf } from '@/lib/tools/gabung/pdf';
import { md5 } from '@/lib/tools/gabung/sandi';
import { bacaGambar } from '@/lib/tools/gambar/periksa';
import { sidikPdf } from '@/lib/tools/gabung/sidik';
import { TOOLS } from '@/lib/tools/registry';
import { fresh, layout } from '@/lib/documents/state';
import { renderPdfBuffer } from '@/lib/engine/pdf';

const B = (b: Uint8Array) => new Uint8Array(b);
const kunci = (n: string) => B(readFileSync(path.resolve(import.meta.dirname, '../contoh/sandi', n + '.pdf')));

/** Gabungkan seluruh atau sebagian halaman, lalu buka kembali hasilnya. */
const gabung = async (L: [Uint8Array, number[]?][]) => {
  const g = await gabungan();
  for (const [b, h] of L) await g.pdf(await bukaPdf(B(b)), h);
  const bytes = Buffer.from(await g.selesai());
  const doc = await PDFDocument.load(B(bytes), { updateMetadata: false });
  return { bytes, doc, hal: await baca(bytes) };
};
/** Teks, ukuran, dan putaran tiap halaman menurut pdf.js. */
const baca = async (b: Buffer) => {
  const d = await getDocument({ data: B(b), verbosity: 0 }).promise, L = [];
  for (let i = 1; i <= d.numPages; i++) {
    const p = await d.getPage(i), t = await p.getTextContent();
    L.push({ teks: t.items.map((x) => ('str' in x ? x.str : '')).join('').trim(), kotak: p.view, putar: p.rotate, anot: await p.getAnnotations() });
  }
  return L;
};
/** Semua kamus di hasil, termasuk yang bersarang. */
const kamus = (doc: PDFDocument) => {
  const L: PDFDict[] = [];
  const jalan = (o?: PDFObject) => {
    if (o instanceof PDFRawStream) return jalan(o.dict);
    if (o instanceof PDFArray) return o.asArray().forEach(jalan);
    if (o instanceof PDFDict) { L.push(o); o.values().forEach(jalan); }
  };
  doc.context.enumerateIndirectObjects().forEach(([, o]) => jalan(o));
  return L;
};

/** Seluruh isi kamus sebagai teks: hasilnya memakai aliran objek terkompresi, jadi mencari di byte mentah tidak cukup. */
const teksObjek = (doc: PDFDocument) => kamus(doc).map(String).join('\n');

describe('rentang halaman', () => {
  it('kosong berarti semua; urutan mengikuti yang ditulis', () => {
    expect(bacaRentang('', 3)).toEqual({ halaman: [0, 1, 2], galat: '' });
    expect(bacaRentang('  ', 2)).toEqual({ halaman: [0, 1], galat: '' });
    expect(bacaRentang('1-3, 5', 5).halaman).toEqual([0, 1, 2, 4]);
    expect(bacaRentang('5,1 – 2,', 5).halaman).toEqual([4, 0, 1]);
    expect(bacaRentang('3-3', 5).halaman).toEqual([2]);
  });
  it.each([
    ['0', 'dimulai dari 1'], ['0-2', 'dimulai dari 1'], ['6', 'Halaman 6 tidak ada. PDF ini punya 5 halaman.'], ['4-9', 'Halaman 9 tidak ada'], ['5-2', 'terbalik. Tulis 2-5.'],
    ['1-3, 2', 'Halaman 2 ditulis dua kali'], ['a', 'Contoh: 1-3, 5'], ['1-', 'Contoh'], ['-3', 'Contoh'], ['1-2-3', 'Contoh'], ['1 3', 'Contoh'], ['1,,2', 'Contoh'], [',', 'Contoh'], ['1.5', 'Contoh'], ['99999999999999999999', 'tidak ada'], ['1-999999999999', 'tidak ada'],
  ])('%s ditolak dengan penjelasan', (s, pesan) => {
    const r = bacaRentang(s, 5);
    expect(r.galat).toContain(pesan);
    expect(r.halaman).toEqual([]);
  });
});

it('nama hasil dibersihkan, selalu berakhiran .pdf sekali, dan tidak pernah kosong', () => {
  for (const [a, b] of [['', 'gabungan.pdf'], ['  .pdf', 'gabungan.pdf'], ['gabungan.pdf', 'gabungan.pdf'], ['Lamaran Kerja', 'Lamaran Kerja.pdf'], ['a/b\\c:d*?"<>|.PDF', 'a-b-c-d------.pdf'], ['berkas 🎓.pdf', 'berkas 🎓.pdf'], ['CON', '_CON.pdf'], ['ijazah.jpg', 'ijazah.jpg.pdf'], ['x\u202efdp.exe', 'xfdp.exe.pdf']])
    expect(namaGabungan(a), a).toBe(b);
  expect(namaGabungan('n'.repeat(300)).length).toBe(94);
});

describe('jenis dan batas', () => {
  it('ditentukan dari isi: PDF, gambar, dan penolakan Word serta Excel dengan saran', () => {
    expect(jenisGabung(B(polos('a')))).toBe('pdf');
    expect(jenisGabung(B(Buffer.concat([Buffer.from('sampah\r\n'.repeat(40)), polos('a')])))).toBe('pdf');
    expect(jenisGabung(B(jpg({ w: 8, h: 8, warna: sudut(8, 8) })))).toBe('gambar');
    const zip = (n: string) => B(Buffer.from('PK\x03\x04' + '\0'.repeat(26) + '[Content_Types].xml' + n, 'latin1')), ole = (n: string) => B(Buffer.concat([Buffer.from('d0cf11e0a1b11ae1', 'hex'), Buffer.alloc(600), Buffer.from(n, 'utf16le')]));
    for (const [b, m] of [[zip('word/document.xml'), /Word.*PDF/], [ole('WordDocument'), /Word.*PDF/], [B(Buffer.from('{\\rtf1')), /Word.*PDF/], [zip('xl/workbook.xml'), /Excel.*PDF/], [ole('Workbook'), /Excel.*PDF/], [zip('ppt/slides'), /PowerPoint.*PDF/], [zip('foto.txt'), /ZIP/], [B(Buffer.from('halo')), /bukan PDF atau gambar/], [B(Buffer.from('\0\0\0\x18ftypheic', 'latin1')), /HEIC/], [new Uint8Array(), /0 byte/]] as const)
      expect(() => jenisGabung(b)).toThrow(m);
  });
  it('batas di registry sama dengan yang dipakai', () => {
    const { file, perFile, total } = BATAS_GABUNG;
    expect(TOOLS.find((t) => t.id === 'gabungpdf')!.accept).toEqual({ kinds: ['pdf', 'jpg', 'png', 'webp'], maxFiles: file, maxFileBytes: perFile, maxTotalBytes: total });
  });
  it('20 file, 50 MB per file, dan 100 MB total', () => {
    const f = (mb: number, name = 'a') => ({ name, size: mb * 1024 ** 2 });
    expect(BATAS_GABUNG).toMatchObject({ file: 20, perFile: 50 * 1024 ** 2, total: 100 * 1024 ** 2, halaman: 500 });
    expect(terima([], [f(50), f(50), f(1, 'lebih')], BATAS_GABUNG)).toMatchObject({ masuk: [f(50), f(50)], pesan: expect.stringContaining('lebih') });
    expect(terima([], Array.from({ length: 21 }, () => f(1)), BATAS_GABUNG).masuk).toHaveLength(20);
  });
});

describe('PDF rusak', () => {
  it.each([
    ['terpotong setengah', B(polos('a', 6).subarray(0, 1200))], ['terpotong di akhir', B(polos('a', 3).subarray(0, -200))], ['0 halaman', B(pdf([]))], ['hanya kepala', B(Buffer.from('%PDF-1.7\n'))],
    ['halaman hilang', B(Buffer.from(polos('a', 3).toString('latin1').replace('/Kids[4 0 R 6 0 R', '/Kids[4 0 R 66 0 R'), 'latin1'))],
    ['isi halaman hilang', B(Buffer.from(polos('a', 3).toString('latin1').replace('/Contents 7 0 R', '/Contents 99 0 R'), 'latin1'))],
    ['pohon halaman berputar', B(rakit(['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Count 1/Kids[2 0 R]>>']))],
    // PDF web (linearized) punya %%EOF di depan; sisanya terpotong
    ['terpotong sesudah %%EOF pertama', B(Buffer.concat([polos('a', 1), Buffer.from('90 0 obj\n<</Type/Page/Contents 91 0 R>>\nendobj\n91 0 obj\n<</Length 900>>stream\nabc')]))],
  ])('%s', async (_, b) => { await expect(periksaPdf(b)).rejects.toThrow(/rusak|terpotong/); });
  it('sampah sesudah akhir file dan startxref yang salah tetap diterima', async () => {
    const s = polos('a', 2).toString('latin1');
    expect((await periksaPdf(B(Buffer.from(s + '\n<!-- iklan -->\n'.repeat(300), 'latin1')))).halaman).toBe(2);
    expect((await periksaPdf(B(Buffer.from(s.replace(/startxref\n\d+/, 'startxref\n7'), 'latin1')))).halaman).toBe(2);
  });
  it('halaman tanpa /Type tetap dihitung', async () => {
    const b = B(Buffer.from(polos('a', 3).toString('latin1').replaceAll('<</Type/Page/', '<</'), 'latin1'));
    expect((await gabung([[b]])).hal.map((h) => h.teks)).toEqual(['a 1', 'a 2', 'a 3']);
  });
});

describe('sandi dan batasan pemilik', () => {
  it('md5 sama dengan node:crypto', () => {
    for (const n of [0, 1, 55, 56, 63, 64, 65, 200]) { const b = B(Buffer.alloc(n, 'aÿ', 'latin1')); expect(Buffer.from(md5(b)).toString('hex')).toBe(createHash('md5').update(b).digest('hex')); }
  });
  it.each(['rc4-40', 'rc4-128', 'rc4-128-padat', 'aes-128', 'aes-128-padat', 'aes-256', 'aes-256-padat'])('%s: diminta, sandi salah, lalu sandi pembuka atau pemilik diterima', async (n) => {
    expect(await periksaPdf(kunci(n))).toMatchObject({ minta: 'sandi', halaman: 0 });
    expect(await periksaPdf(kunci(n), 'keliru')).toMatchObject({ minta: 'salah' });
    for (const s of ['rahasia', 'pemilik']) {
      const i = await periksaPdf(kunci(n), s);
      expect(i).toMatchObject({ jenis: 'pdf', halaman: 2, bersandi: true });
      expect(i.minta).toBeUndefined();
      // salinan terbuka dipakai untuk menggabung, jadi sandinya tidak perlu disimpan
      const isi = new Uint8Array(await i.isi!.arrayBuffer());
      expect(await periksaPdf(isi)).toMatchObject({ halaman: 2, bersandi: false });
      expect(teksObjek(await PDFDocument.load(isi, { updateMetadata: false })), 'kunci lama tidak ikut').not.toMatch(/\/Standard|\/Encrypt/);
      const { bytes, doc, hal } = await gabung([[isi]]);
      expect(hal.map((h) => h.teks)).toEqual(['Kunci 1', 'Kunci 2']);
      expect(hal[0].anot.find((a) => a.subtype === 'Link')?.unsafeUrl ?? hal[0].anot.find((a) => a.subtype === 'Link')?.url).toContain('https://contoh.test/a(b');
      expect(hal[0].anot.find((a) => a.subtype === 'Text')?.contentsObj.str).toBe('\u2028 catatan \u0128');
      expect(teksObjek(doc)).not.toMatch(/\/Standard|\/Encrypt|rahasia|pemilik/);
      expect(bytes.toString('latin1')).not.toMatch(/\/Encrypt|\/Standard/);
      expect(doc.isEncrypted).toBe(false);
    }
  });
  it('objek yang gagal dibuka kuncinya membuat file ditolak, bukan hilang dari hasil', async () => {
    const s = Buffer.from(kunci('rc4-128')).toString('latin1');
    await expect(periksaPdf(B(Buffer.from(s.replace('endstream', 'xxxxxxxxx'), 'latin1')), 'rahasia')).rejects.toThrow(/tidak bisa dibuka kuncinya/);
  });
  it('dibatasi pemiliknya: ditolak, juga sesudah sandi pembuka benar; sandi pemilik diterima', async () => {
    await expect(periksaPdf(kunci('batas-tanpa-sandi'))).rejects.toThrow(/dibatasi pemiliknya/);
    for (const n of ['batas-rc4', 'batas-aes-256']) {
      expect(await periksaPdf(kunci(n))).toMatchObject({ minta: 'sandi' });
      await expect(periksaPdf(kunci(n), 'rahasia'), n).rejects.toThrow(/dibatasi pemiliknya/);
      expect(await periksaPdf(kunci(n), 'pemilik'), n).toMatchObject({ halaman: 2, bersandi: true });
    }
  });
  it('terkunci tanpa sandi pembuka dan tanpa batasan: langsung terbuka', async () => {
    const i = await periksaPdf(kunci('bebas-tanpa-sandi'));
    expect(i).toMatchObject({ halaman: 2, bersandi: false });
    expect(i.isi).toBeDefined();
  });
});

describe('formulir dan tanda tangan', () => {
  it('isian menjadi bagian halaman, tanpa formulir dan tanpa skripnya; pengguna diberi tahu', async () => {
    const i = await periksaPdf(B(formulir()));
    expect(i.catatan).toEqual([expect.stringMatching(/Formulir.*tetap terlihat/)]);
    const { hal, doc } = await gabung([[formulir()], [polos('b')]]);
    expect(hal[0].teks).toContain('ISIAN-TETAP');
    expect(hal[0].anot).toEqual([]);
    expect(doc.catalog.has(PDFName.of('AcroForm'))).toBe(false);
    expect(teksObjek(doc)).not.toContain('SKRIP-JAHAT');
  });
  it.each([['tanpa tampilan', { tanpaTampilan: true }], ['meminta tampilan dibuat ulang', { perluTampilan: true }], ['tampilannya kosong', { basi: true }], ['XFA dinamis', { xfa: 'dinamis' as const }]])('isian yang %s ditolak dengan saran mencetak ke PDF', async (_, o) => {
    await expect(periksaPdf(B(formulir(o)))).rejects.toThrow(/cetak.*PDF/i);
  });
  it('tanda tangan digital: diberi tahu, gambarnya tetap ada', async () => {
    const i = await periksaPdf(B(formulir({ ttd: true })));
    expect(i.catatan.join(' ')).toMatch(/Tanda tangan digital tidak berlaku lagi/);
    const { doc } = await gabung([[formulir({ ttd: true })]]);
    expect(kamus(doc).some((d) => d.get(PDFName.of('Type')) === PDFName.of('Sig'))).toBe(false);
    expect(doc.getPage(0).node.Resources()!.lookup(PDFName.of('XObject'), PDFDict).keys()).toHaveLength(4);
  });
  it('PDF biasa tanpa catatan', async () => { expect((await periksaPdf(B(polos('a')))).catatan).toEqual([]); });
});

describe('isi hasil', () => {
  it('urutan, ukuran, putaran, CropBox, dan teks tiap halaman sama dengan aslinya', async () => {
    const a = pdf([{ teks: 'A1', putar: 90 }, { teks: 'A2', kotak: [0, 0, 595, 842] }, { teks: 'A3', putar: 180, crop: [50, 60, 200, 300] }]);
    const b = pdf([{ teks: 'B1', kotak: [-20, -30, 280, 170], putar: 270 }, { teks: 'B2', lain: '/UserUnit 2' }]);
    const A = await baca(a), C = await baca(b), { hal, doc } = await gabung([[a], [b], [a, [2, 0]]]);
    const inti = (h: typeof A[number]) => ({ teks: h.teks, kotak: h.kotak, putar: h.putar });
    expect(hal.map(inti)).toEqual([...A, ...C, A[2], A[0]].map(inti));
    expect(doc.getPage(4).node.get(PDFName.of('UserUnit'))?.toString()).toBe('2');
    expect(doc.getProducer()).toBe('Praktisin');
  });
  it('aliran halaman dan gambar tidak dikompres ulang', async () => {
    const foto = jpg({ w: 16, h: 16, warna: sudut(16, 16) }).toString('latin1');
    const a = pdf([{ teks: 'Foto', isi: 'q 100 0 0 100 10 10 cm /G Do Q', sumber: '/XObject<</G 6 0 R>>' }], { lain: [aliran(foto, '/Type/XObject/Subtype/Image/Width 16/Height 16/BitsPerComponent 8/ColorSpace/DeviceRGB/Filter/DCTDecode')] });
    expect((await gabung([[a]])).bytes.toString('latin1')).toContain(foto);
  });
  it('lapisan tersembunyi tetap tersembunyi, dari beberapa file sekaligus', async () => {
    const { bytes } = await gabung([[berlapis()], [polos('x')], [berlapis(true)]]);
    const c = await (await getDocument({ data: B(bytes), verbosity: 0 }).promise).getOptionalContentConfig();
    const tampil = [...c].map(([, g]) => `${g.name} ${g.visible}`);
    expect(tampil.sort()).toEqual(['Sembunyi false', 'Sembunyi false', 'Tampil true', 'Tampil true']);
  });
  it('tautan web dan antarhalaman tetap tepat; skrip dan peluncur program tidak ikut', async () => {
    const { bytes, hal, doc } = await gabung([[polos('depan')], [bertaut()]]);
    const L = hal[1].anot.filter((a) => a.subtype === 'Link');
    expect(L.map((a) => a.url ?? a.dest?.[0])).toEqual(['https://contoh.test/a', expect.anything(), expect.anything()]);
    const d = await getDocument({ data: B(bytes), verbosity: 0 }).promise;
    for (const a of L.slice(1)) expect(await d.getPageIndex(a.dest[0])).toBe(3);
    expect(hal[1].anot.map((a) => a.subtype)).toContain('Highlight');
    expect(teksObjek(doc)).not.toMatch(/kalkulator|SKRIP-JAHAT/);
    for (const k of kamus(doc)) { expect(k.get(PDFName.of('S'))).not.toBe(PDFName.of('JavaScript')); for (const n of ['JS', 'AA', 'OpenAction', 'Next']) expect(k.has(PDFName.of(n)), n).toBe(false); }
    expect(kamus(doc).filter((k) => k.get(PDFName.of('Type')) === PDFName.of('Page')), 'tidak ada halaman yatim').toHaveLength(4);
  });
  it('tautan ke halaman yang tidak ikut dibuang, bukan salah tujuan', async () => {
    const { hal } = await gabung([[bertaut(), [0, 1]]]);
    expect(hal[0].anot.filter((a) => a.subtype === 'Link').map((a) => a.url)).toEqual(['https://contoh.test/a']);
  });
  it('sumber daya yang dipakai bersama tidak digandakan per halaman', async () => {
    const { doc } = await gabung([[polos('a', 30)]]);
    expect(kamus(doc).filter((k) => k.get(PDFName.of('Type')) === PDFName.of('Font'))).toHaveLength(1);
  });
  it('gambar menjadi halaman A4 di antara PDF, JPG apa adanya', async () => {
    const g = await gabungan(), foto = jpg({ w: 20, h: 12, warna: sudut(20, 12) });
    await g.pdf(await bukaPdf(B(polos('a'))));
    g.gambar(bacaGambar(B(foto)));
    g.gambar(bacaGambar(B(png({ w: 5, h: 9, titik: sudut(5, 9) }))));
    await g.pdf(await bukaPdf(B(polos('b'))));
    const bytes = Buffer.from(await g.selesai()), hal = await baca(bytes);
    expect(hal.map((h) => [h.teks, ...h.kotak.slice(2).map(Math.round)])).toEqual([['a 1', 300, 400], ['', 842, 595], ['', 595, 842], ['b 1', 300, 400]]);
    expect(bytes.includes(foto)).toBe(true);
  });
  it('500 halaman boleh, 501 ditolak', async () => {
    const g = await gabungan(), b = await bukaPdf(B(polos('a', 500)));
    await g.pdf(b);
    expect(g.halaman()).toBe(500);
    await expect(g.pdf(await bukaPdf(B(polos('b'))))).rejects.toThrow(/500 halaman/);
    expect((await baca(Buffer.from(await g.selesai()))).at(-1)!.teks).toBe('a 500');
  });
});

describe('dokumen Praktisin', () => {
  const buat = async (id: string, data: Record<string, unknown> = {}) => {
    const S = fresh(id);
    return new Uint8Array(await renderPdfBuffer(layout(id, { ...S, data: { ...S.data, ...data } }), 'uji', async (f, w) => readFileSync(path.resolve(import.meta.dirname, `../../public/fonts/doc/${f}-${w}.ttf`)).toString('base64')));
  };
  it('CV dan surat lamaran digabung: teks setiap halaman sama dengan aslinya', async () => {
    const a = await buat('cv'), b = await buat('lamaran'), A = await baca(Buffer.from(a)), C = await baca(Buffer.from(b));
    expect((await gabung([[a], [b]])).hal.map((h) => [h.teks, h.kotak])).toEqual([...A, ...C].map((h) => [h.teks, h.kotak]));
  });
  it('sidik sama bila diunduh ulang di waktu lain, dan berbeda bila isinya berubah', async () => {
    const sidik = async (b: Uint8Array) => sidikPdf(new Blob([new Uint8Array(b)])), a = await buat('cv');
    await new Promise((r) => setTimeout(r, 1100)); // waktu pembuatan di PDF bersatuan detik
    const b = await buat('cv');
    expect(Buffer.from(a).equals(Buffer.from(b)), 'byte-nya memang berbeda').toBe(false);
    expect(await sidik(b)).toBe(await sidik(a));
    expect(await sidik(await buat('cv', { name: 'Nama Lain' }))).not.toBe(await sidik(a));
  });
});

it('nomor objek pembuat contoh benar', () => { expect(polos('a', 2).toString('latin1')).toContain(`/Kids[${nomorHal(0)} 0 R ${nomorHal(1)} 0 R]`); expect(PDFRef.of(4).toString()).toBe('4 0 R'); });
