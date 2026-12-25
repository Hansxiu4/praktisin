/* Gambar ke PDF: tata halaman dan isi PDF yang dibuka kembali. */
import { inflateSync } from 'node:zlib';
import { decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream } from '@cantoo/pdf-lib';
import { describe, expect, it } from 'vitest';
import { chunk, icc, iccp, jpg, png, sudut, type OpsiPng } from '../contoh/gambar';
import { bacaGambar } from '@/lib/tools/gambar/periksa';
import { susunPdf, tataHalaman, type OpsiPdf } from '@/lib/tools/gambar/pdf';

const B = (b: Uint8Array) => new Uint8Array(b);
const O: OpsiPdf = { ukuran: 'a4', arah: 'otomatis', margin: 'tanpa' };
const mm = (n: number) => n * 72 / 25.4;
const warna = sudut(20, 12);

const buat = async (L: Buffer[], o = O) => {
  const s = await susunPdf(o);
  for (const b of L) s.tambah(bacaGambar(B(b)));
  const bytes = await s.selesai();
  const doc = await PDFDocument.load(bytes);
  const gambar = doc.getPages().map((p) => {
    const X = p.node.Resources()!.lookup(PDFName.of('XObject'), PDFDict);
    return X.lookup(X.keys()[0]) as PDFRawStream;
  });
  return { bytes: Buffer.from(bytes), doc, gambar };
};
const angka = (s: PDFRawStream, k: string) => s.dict.lookup(PDFName.of(k), PDFNumber).asNumber();

describe('tata halaman', () => {
  it('ukuran kertas dan arah', () => {
    const u = (w: number, h: number, o: Partial<OpsiPdf>) => { const t = tataHalaman(w, h, { ...O, ...o }); return [t.lebar, t.tinggi].map((n) => Math.round(n / 72 * 254) / 10); };
    expect(u(300, 400, {})).toEqual([210, 297]);
    expect(u(400, 300, {})).toEqual([297, 210]);
    expect(u(400, 300, { arah: 'tegak' })).toEqual([210, 297]);
    expect(u(300, 400, { arah: 'mendatar', ukuran: 'f4' })).toEqual([330, 215]);
    expect(u(300, 400, { ukuran: 'letter' })).toEqual([215.9, 279.4]);
  });
  it('gambar tidak terpotong atau gepeng, berada di tengah, dan menghormati margin', () => {
    for (const [w, h] of [[4000, 3000], [3000, 4000], [1, 1], [1, 20000], [20000, 1], [77, 78]])
      for (const ukuran of ['a4', 'f4', 'letter', 'gambar'] as const) for (const arah of ['otomatis', 'tegak', 'mendatar'] as const) for (const margin of ['tanpa', 'kecil', 'normal'] as const) {
        const t = tataHalaman(w, h, { ukuran, arah, margin }), m = mm({ tanpa: 0, kecil: 10, normal: 20 }[margin]);
        expect(t.w / t.h / (w / h)).toBeCloseTo(1, 6);
        expect(Math.min(t.x, t.y)).toBeGreaterThanOrEqual(m - 1e-6);
        expect(t.x * 2 + t.w).toBeCloseTo(t.lebar, 6);
        expect(t.y * 2 + t.h).toBeCloseTo(t.tinggi, 6);
        expect(Math.max(t.lebar, t.tinggi)).toBeLessThanOrEqual(14400);
        expect(Math.min(t.lebar, t.tinggi)).toBeGreaterThanOrEqual(3);
      }
  });
});

describe('isi PDF', () => {
  it('JPG masuk apa adanya tanpa metadata; urutan dan arah halaman benar', async () => {
    const a = jpg({ w: 20, h: 12, warna, orient: 6, gps: true, icc: icc(), komentar: 'RAHASIA' }), b = jpg({ w: 16, h: 8, warna, progresif: true }), polos = jpg({ w: 20, h: 12, warna });
    const { bytes, doc, gambar } = await buat([a, b]);
    expect(doc.getPages().map((p) => [p.getWidth() < p.getHeight(), p.getRotation().angle])).toEqual([[true, 0], [false, 0]]);
    expect(gambar.map((g) => [angka(g, 'Width'), angka(g, 'Height'), g.dict.get(PDFName.of('Filter'))!.toString()])).toEqual([[20, 12, '/DCTDecode'], [16, 8, '/DCTDecode']]);
    const isi = Buffer.from(gambar[0].contents), dqt = (x: Buffer) => x.subarray(x.indexOf(Buffer.from([0xff, 0xdb])));
    expect(dqt(isi).equals(dqt(a))).toBe(true);
    expect(dqt(isi).equals(dqt(polos))).toBe(true);
    expect(Buffer.from(gambar[1].contents).equals(b)).toBe(true);
    expect(bytes.toString('latin1')).not.toMatch(/RAHASIA|Exif/);
    expect(bytes.toString('latin1')).not.toMatch(/pdf-lib/);
  });
  it('profil ICC menjadi ruang warna; CMYK Adobe dibalik; hitam putih memakai abu', async () => {
    const { gambar } = await buat([jpg({ w: 8, h: 8, warna, icc: icc() }), jpg({ w: 8, h: 8, komp: 4, warna: () => [10, 20, 30, 40] }), jpg({ w: 8, h: 8, komp: 1, warna }), png({ w: 4, h: 4, titik: warna, awal: [iccp(icc())] })]);
    const cs = (i: number) => gambar[i].dict.lookup(PDFName.of('ColorSpace'))!;
    for (const i of [0, 3]) {
      const a = cs(i) as PDFArray;
      expect(a.get(0).toString()).toBe('/ICCBased');
      expect([...decodePDFRawStream(a.lookup(1) as PDFRawStream).decode()]).toEqual(icc());
    }
    expect(cs(1).toString()).toBe('/DeviceCMYK');
    expect(gambar[1].dict.get(PDFName.of('Decode'))!.toString()).toBe('[ 1 0 1 0 1 0 1 0 ]');
    expect(cs(2).toString()).toBe('/DeviceGray');
  });
  it('PNG tanpa alfa memakai data aslinya, termasuk 16 bit dan palet', async () => {
    const L: OpsiPng[] = [{ w: 9, h: 5, titik: warna }, { w: 9, h: 5, bit: 16, titik: (x) => [x * 7000, 1, 65535] }, { w: 9, h: 5, tipe: 3, bit: 2, titik: (x) => [x & 3], awal: [chunk('PLTE', [255, 0, 0, 0, 255, 0, 0, 0, 255, 9, 9, 9]), chunk('tRNS', [255, 0, 128])] }];
    const { gambar } = await buat(L.map(png));
    gambar.forEach((g, i) => {
      const b = png(L[i]), idat: Buffer[] = [];
      for (let p = 8; p < b.length;) { const n = b.readUInt32BE(p); if (b.toString('latin1', p + 4, p + 8) === 'IDAT') idat.push(b.subarray(p + 8, p + 8 + n)); p += n + 12; }
      expect(Buffer.from(g.contents).equals(Buffer.concat(idat)), String(i)).toBe(true);
      expect(angka(g, 'BitsPerComponent')).toBe(L[i].bit ?? 8);
    });
    // palet transparan dicampur dengan putih: hijau tembus penuh jadi putih, biru setengah jadi biru muda
    expect(gambar[2].dict.lookup(PDFName.of('ColorSpace'))!.toString()).toMatch(/Indexed \/DeviceRGB 3 <ff0000ffffff7f7fff090909>/i);
  });
  it('PNG beralfa diratakan di atas putih tanpa mengubah titik yang pekat, 8 dan 16 bit, juga interlace', async () => {
    const o = (bit: 8 | 16, interlace: boolean): OpsiPng => { const m = 2 ** bit - 1; return { w: 7, h: 6, tipe: 6, bit, interlace, titik: (x, y) => [x * 9, y * 9, m, x === 0 ? 0 : x === 1 ? (m - 1) / 2 + 0.5 | 0 : m] }; };
    for (const bit of [8, 16] as const) for (const inter of [false, true]) {
      const P = o(bit, inter), { gambar: [g] } = await buat([png(P)]), m = 2 ** bit - 1;
      const palsu = png({ w: 7, h: 6, bit, titik: () => [0, 0, 0] });
      const kepala = palsu.subarray(0, 33);
      const { bacaBaris, bacaPng } = await import('@/lib/tools/gambar/png');
      expect(inflateSync(g.contents).length).toBe(6 * (1 + 7 * 3 * bit / 8));
      const p = bacaPng(B(Buffer.concat([kepala, chunk('IDAT', g.contents), chunk('IEND', [])])));
      bacaBaris(p, (b, y) => {
        const n = (i: number) => (bit === 8 ? b[i] : b[i * 2] << 8 | b[i * 2 + 1]);
        expect([n(0), n(1), n(2)]).toEqual([m, m, m]);
        for (let x = 1; x < 7; x++) {
          const [r, h, u, a] = P.titik(x, y), c = (v: number) => Math.round((v * a + m * (m - a)) / m);
          expect([n(x * 3), n(x * 3 + 1), n(x * 3 + 2)]).toEqual([c(r), c(h), c(u)]);
        }
      });
    }
  });
});
