/* Menulis nomor halaman dan watermark di atas halaman PDF, di Worker. Halamannya disalin mesin Gabung PDF; isi aslinya dibungkus
   menjadi satu objek supaya posisi dan warna yang ditinggalkan isi itu tidak menggeser tulisan baru. Semua letak dihitung menurut
   halaman seperti yang terlihat: sesudah /Rotate, di dalam CropBox, dan dalam pt sebenarnya (/UserUnit). */
import type { PDFDict, PDFDocument, PDFFont, PDFImage, PDFObject } from '@cantoo/pdf-lib';
import { bukaPdf, gabungan, jaga } from '../gabung/pdf';
import { BATAS_SATU_PDF } from '../gambar/batas';
import { GalatFile, type Byte } from '../gambar/jenis';
import { dasarNama } from '../gambar/nama';
import { uraikan } from '../kecil/aliran';
import type { FilePdf } from '../atur/pdf';
import { hurufAsing, tulisNomor, type OpsiCap, type OpsiNomor, type OpsiTanda, type Ukuran } from './teks';

type Lib = typeof import('@cantoo/pdf-lib');
type M6 = [number, number, number, number, number, number];
/** Halaman seperti yang terlihat: ukuran dalam pt dan matriks dari koordinat itu (kiri bawah 0,0) ke koordinat PDF. */
export interface Tampak { w: number; h: number; m: M6 }

export const tampak = (media: number[], crop: number[] | null, putar: number, unit: number): Tampak => {
  const rapi = ([a, b, c, d]: number[]) => [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)];
  const A = rapi(media), C = crop ? rapi(crop) : A, k = [Math.max(A[0], C[0]), Math.max(A[1], C[1]), Math.min(A[2], C[2]), Math.min(A[3], C[3])];
  const [x, y, x2, y2] = k[2] > k[0] && k[3] > k[1] ? k : A, w = x2 - x, h = y2 - y, s = 1 / unit, r = (((Math.round(putar / 90) * 90) % 360) + 360) % 360;
  const m: M6 = r === 90 ? [0, s, -s, 0, x + w, y] : r === 180 ? [-s, 0, 0, -s, x + w, y + h] : r === 270 ? [0, -s, s, 0, x, y + h] : [s, 0, 0, s, x, y];
  return { ...(r % 180 ? { w: h * unit, h: w * unit } : { w: w * unit, h: h * unit }), m };
};

const KALI: Record<Ukuran, number> = { kecil: 0.4, sedang: 0.7, besar: 1 };
const TINGGI = 0.72; // tinggi huruf besar Helvetica terhadap ukurannya
/** Letak satu tulisan nomor: [x, y, ukuran]. */
export const letakNomor = ({ w, h }: Tampak, o: Pick<OpsiNomor, 'posisi' | 'ukuran'>, lebar1: number): [number, number, number] => {
  const tepi = Math.min(28, w * 0.08, h * 0.08), s = Math.min({ kecil: 9, sedang: 11, besar: 15 }[o.ukuran], (w - 2 * tepi) / lebar1), [v, u] = o.posisi.split('-');
  return [u === 'kiri' ? tepi : u === 'kanan' ? w - tepi - lebar1 * s : (w - lebar1 * s) / 2, v === 'atas' ? h - tepi - TINGGI * s : tepi, s];
};
/** Letak watermark selebar `l` dan setinggi `t` pada ukuran 1: skala, sudut, dan titik tengah tiap salinannya. */
export const letakTanda = ({ w, h }: Tampak, o: Pick<OpsiTanda, 'letak' | 'ukuran'>, l: number, t: number): { s: number; sudut: number; titik: [number, number][] } => {
  if (o.letak === 'berulang') {
    const sudut = Math.PI / 6, s = Math.max(Math.min(w, h) * 0.055 * KALI[o.ukuran] / t, 4 / t), dx = l * s + t * s * 3, dy = t * s * 5, R = Math.hypot(w, h) / 2, titik: [number, number][] = [];
    const k = Math.max(1, Math.sqrt((2 * R / dx + 1) * (2 * R / dy + 1) / 400)); // paling banyak sekitar 400 salinan
    for (let y = -Math.floor(R / (dy * k)); y * dy * k <= R; y++)
      for (let x = -Math.floor(R / (dx * k)) - 1; x * dx * k <= R + dx; x++) {
        const a = (x + (y & 1) / 2) * dx * k, b = y * dy * k;
        titik.push([w / 2 + a * Math.cos(sudut) - b * Math.sin(sudut), h / 2 + a * Math.sin(sudut) + b * Math.cos(sudut)]);
      }
    return { s, sudut, titik };
  }
  const sudut = o.letak === 'miring' ? Math.atan2(h, w) : 0, c = Math.cos(sudut), n = Math.sin(sudut);
  const muat = Math.min(0.92 * w / (l * c + t * n), 0.92 * h / (l * n + t * c), 0.3 * Math.min(w, h) / t);
  return { s: muat * KALI[o.ukuran], sudut, titik: [[w / 2, h / 2]] };
};

const angka = (...n: number[]) => n.map((x) => +x.toFixed(4)).join(' ');
const rgb = (h: string) => angka(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255));

/** Bungkus isi halaman menjadi satu Form XObject; sumber dayanya ikut masuk. */
const bungkus = (L: Lib, doc: PDFDocument, d: PDFDict) => {
  const N = L.PDFName.of, ctx = doc.context, c = d.lookup(N('Contents')), bagian = c instanceof L.PDFArray ? c.asArray().map((_, i) => c.lookup(i)) : c ? [c] : [];
  const isi = bagian.map((s) => {
    if (s instanceof L.PDFRawStream) return uraikan(L, s);
    if (s instanceof L.PDFContentStream) return s.getUnencodedContents();
    if (s instanceof L.PDFFlateStream) return L.decodePDFRawStream(L.PDFRawStream.of(s.dict, s.getContents())).decode();
    throw new GalatFile('Isi halaman PDF ini tidak bisa dibaca.');
  });
  const n = new Uint8Array(isi.reduce((s, b) => s + b.length + 1, 0));
  let p = 0;
  for (const b of isi) { n.set(b, p); p += b.length; n[p++] = 10; }
  const kamus: Record<string, PDFObject> = { BBox: d.get(N('MediaBox'))! }, r = d.get(N('Resources'));
  if (r) kamus.Resources = r;
  return ctx.register(ctx.flateStream(n, { Type: 'XObject', Subtype: 'Form', ...kamus }));
};

export interface LogoPng { png: Byte; w: number; h: number }
/** `letak`: bila file ini hanya cuplikan satu halaman, nomor halaman aslinya dan jumlah seluruhnya. */
export const capPdf = (b: Byte, nama: string, o: OpsiCap, logo: LogoPng | null, letak?: { i: number; jumlah: number }, maju?: () => void): Promise<FilePdf> => jaga(async () => {
  const asing = o.tanda && !logo ? hurufAsing(o.tanda.teks) : [];
  if (asing.length) throw new GalatFile(`Huruf ${asing.join(' ')} belum bisa dipakai di watermark.`);
  const S = await bukaPdf(b), g = await gabungan(BATAS_SATU_PDF.halaman), { L, doc } = g, ctx = doc.context, N = L.PDFName.of;
  await g.pdf(S, undefined, maju);
  const biasa: PDFFont = await doc.embedFont(L.StandardFonts.Helvetica), tebal: PDFFont = await doc.embedFont(L.StandardFonts.HelveticaBold);
  const gambar: PDFImage | null = logo ? await doc.embedPng(logo.png) : null;
  const deret = (d: PDFDict, k: string) => { const a = d.lookup(N(k)); return a instanceof L.PDFArray && a.size() >= 4 ? a.asRectangle() : null; };
  const kotak = (d: PDFDict, k: string) => { const r = deret(d, k); return r ? [r.x, r.y, r.x + r.width, r.y + r.height] : null; };
  const satu = (d: PDFDict, k: string, bila: number) => { const n = d.lookup(N(k)); return n instanceof L.PDFNumber ? n.asNumber() : bila; };
  const tembus = o.tanda ? ctx.register(ctx.obj({ Type: 'ExtGState', ca: o.tanda.pekat, CA: o.tanda.pekat })) : null;

  const H = doc.getPages(), jumlah = letak?.jumlah ?? H.length;
  H.forEach((hal, i) => {
    if (i % 25 === 0) maju?.();
    const d = hal.node as PDFDict, T = tampak(kotak(d, 'MediaBox') ?? [0, 0, 612, 792], kotak(d, 'CropBox'), satu(d, 'Rotate', 0), satu(d, 'UserUnit', 1) || 1);
    let s = `q /Asli Do Q\nq ${angka(...T.m)} cm\n`;
    if (o.tanda) {
      const t = o.tanda, l = gambar ? gambar.width / gambar.height : tebal.widthOfTextAtSize(t.teks, 1), tinggi = gambar ? 1 : TINGGI, P = letakTanda(T, t, l, tinggi);
      const cos = Math.cos(P.sudut), sin = Math.sin(P.sudut), teks = gambar ? '' : tebal.encodeText(t.teks).toString();
      s += `q /Tembus gs ${rgb(t.warna)} rg\n`;
      for (const [x, y] of P.titik) {
        // sudut kiri bawah tulisan, supaya titik tengahnya tepat di (x, y)
        const a = -l * P.s / 2, c = -tinggi * P.s / 2, X = x + a * cos - c * sin, Y = y + a * sin + c * cos;
        s += gambar ? `q ${angka(l * P.s * cos, l * P.s * sin, -P.s * sin, P.s * cos, X, Y)} cm /Logo Do Q\n` : `BT /Tebal ${angka(P.s)} Tf ${angka(cos, sin, -sin, cos, X, Y)} Tm ${teks} Tj ET\n`;
      }
      s += 'Q\n';
    }
    const no = o.nomor ? tulisNomor(letak?.i ?? i, jumlah, o.nomor) : '';
    if (no) {
      const [x, y, u] = letakNomor(T, o.nomor!, biasa.widthOfTextAtSize(no, 1));
      s += `${rgb(o.nomor!.warna)} rg BT /Biasa ${angka(u)} Tf ${angka(x, y)} Td ${biasa.encodeText(no)} Tj ET\n`;
    }
    const asli = bungkus(L, doc, d);
    d.set(N('Resources'), ctx.obj({ XObject: { Asli: asli, ...(gambar ? { Logo: gambar.ref } : {}) }, Font: { Biasa: biasa.ref, Tebal: tebal.ref }, ...(tembus ? { ExtGState: { Tembus: tembus } } : {}) }));
    d.set(N('Contents'), ctx.register(ctx.flateStream(s + 'Q')));
  });
  return { nama: `${dasarNama(nama)}-${o.tanda ? (o.nomor ? 'bertanda' : 'watermark') : 'bernomor'}.pdf`, blob: new Blob([await g.selesai()], { type: 'application/pdf' }), halaman: H.length };
});
