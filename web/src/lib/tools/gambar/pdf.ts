/* Gambar ke PDF, satu gambar per halaman. Data JPG dan PNG tanpa alfa masuk apa adanya; orientasi EXIF menjadi putaran
   di halaman. @cantoo/pdf-lib dimuat saat dibutuhkan dan hanya dipakai menulis objek PDF: penyisip gambarnya sendiri
   mengabaikan profil warna dan menurunkan PNG 16 bit menjadi 8 bit. */
import type { PDFDocument, PDFRef } from '@cantoo/pdf-lib';
import { MATRIKS } from './exif';
import { ruangIcc } from './icc';
import type { Byte } from './jenis';
import { satukan } from './jpg';
import type { Gambar } from './periksa';
import { paletRata, ratakan } from './png';

export interface OpsiPdf { ukuran: 'a4' | 'f4' | 'letter' | 'gambar'; arah: 'otomatis' | 'tegak' | 'mendatar'; margin: 'tanpa' | 'kecil' | 'normal' }

const mm = (n: number) => n * 72 / 25.4;
const KERTAS = { a4: [210, 297], f4: [215, 330], letter: [215.9, 279.4] };
const MARGIN = { tanpa: 0, kecil: 10, normal: 20 };
/** Batas sisi halaman menurut spesifikasi PDF (14.400 pt), dikurangi 1 untuk pembulatan. */
const MAKS = 14399, MIN = 3;

/** Ukuran halaman dan letak gambar dalam pt. Gambar selalu utuh, sebanding, dan di tengah. */
export const tataHalaman = (w: number, h: number, o: OpsiPdf) => {
  const m = mm(MARGIN[o.margin]);
  let lebar: number, tinggi: number, k: number;
  if (o.ukuran === 'gambar') {
    k = Math.min(0.75, (MAKS - 2 * m) / Math.max(w, h)); // 96 px per inci
    lebar = Math.max(MIN, w * k + 2 * m);
    tinggi = Math.max(MIN, h * k + 2 * m);
  } else {
    const [a, b] = KERTAS[o.ukuran].map(mm), datar = o.arah === 'mendatar' || (o.arah === 'otomatis' && w > h);
    [lebar, tinggi] = datar ? [b, a] : [a, b];
    k = Math.min((lebar - 2 * m) / w, (tinggi - 2 * m) / h);
  }
  return { lebar, tinggi, x: (lebar - w * k) / 2, y: (tinggi - h * k) / 2, w: w * k, h: h * k };
};

export const susunPdf = async (o: OpsiPdf) => {
  const L = await import('@cantoo/pdf-lib');
  const doc = await L.PDFDocument.create({ updateMetadata: false });
  doc.setCreator('Praktisin');
  doc.setProducer('Praktisin');
  doc.setCreationDate(new Date());
  const ctx = doc.context;

  const profil = (icc: Byte | null, ruang: 'RGB' | 'GRAY' | 'CMYK') => {
    const N = { RGB: 3, GRAY: 1, CMYK: 4 }[ruang], alt = { RGB: 'DeviceRGB', GRAY: 'DeviceGray', CMYK: 'DeviceCMYK' }[ruang];
    return icc && ruangIcc(icc) === ruang ? ctx.obj(['ICCBased', ctx.register(ctx.flateStream(icc, { N, Alternate: alt }))]) : L.PDFName.of(alt);
  };
  const daftar = (g: Gambar): PDFRef => {
    const umum = { Type: 'XObject', Subtype: 'Image', Width: g.w0, Height: g.h0 };
    if (g.jpg) {
      const j = g.jpg, ruang = j.komp === 1 ? 'GRAY' : j.komp === 3 ? 'RGB' : 'CMYK';
      return ctx.register(L.PDFRawStream.of(ctx.obj({
        ...umum, BitsPerComponent: 8, ColorSpace: profil(j.icc, ruang), Filter: 'DCTDecode',
        ...(j.komp === 4 && j.adobe ? { Decode: [1, 0, 1, 0, 1, 0, 1, 0] } : {}), // Adobe menyimpan CMYK terbalik
      }), satukan(j.bagian)));
    }
    const p = g.png!, abu = p.tipe === 0 || p.tipe === 4, alfa = p.tipe >= 4;
    const dasar = profil(p.icc, abu ? 'GRAY' : 'RGB'), palet = p.tipe === 3 ? paletRata(p) : null;
    const kunci = p.trns && (p.tipe === 0 || p.tipe === 2) ? Array.from({ length: abu ? 1 : 3 }, (_, i) => p.trns![i * 2] << 8 | p.trns![i * 2 + 1]).flatMap((v) => [v, v]) : null;
    return ctx.register(L.PDFRawStream.of(ctx.obj({
      ...umum, BitsPerComponent: p.bit,
      ColorSpace: palet ? ctx.obj(['Indexed', dasar, palet.length / 3 - 1, L.PDFHexString.of(Array.from(palet, (x) => x.toString(16).padStart(2, '0')).join(''))]) : dasar,
      Filter: 'FlateDecode', DecodeParms: { Predictor: 15, Colors: palet || abu ? 1 : 3, BitsPerComponent: p.bit, Columns: p.w },
      ...(kunci ? { Mask: kunci } : {}),
    }), satukan(alfa || p.interlace ? ratakan(p) : p.idat)));
  };

  return {
    /** dokumen yang sedang disusun, untuk Gabung PDF */
    L, doc: doc as PDFDocument,
    tambah(g: Gambar) {
      const t = tataHalaman(g.w, g.h, o), hal = doc.addPage([t.lebar, t.tinggi]), [a, b, c, d, e, f] = MATRIKS[g.orient];
      const nama = hal.node.newXObject('Gambar', daftar(g));
      // sumbu y PDF ke atas, sedangkan matriks EXIF memakai y ke bawah
      hal.pushOperators(L.pushGraphicsState(), L.concatTransformationMatrix(t.w * a, -t.h * b, -t.w * c, t.h * d, t.x + t.w * (c + e), t.y + t.h * (1 - d - f)), L.drawObject(nama), L.popGraphicsState());
    },
    /** Halaman berukuran cm yang fotonya ditempatkan sendiri, diukur dari kiri atas. Satu gambar cukup disimpan sekali. */
    halamanCm(lebar: number, tinggi: number) {
      const cm = (n: number) => mm(n * 10), hal = doc.addPage([cm(lebar), cm(tinggi)]);
      return {
        gambar(g: Gambar) {
          const nama = hal.node.newXObject('Gambar', daftar(g));
          return (x: number, y: number, w: number, h: number, garis: number) => hal.pushOperators(
            L.pushGraphicsState(), L.concatTransformationMatrix(cm(w), 0, 0, cm(h), cm(x), cm(tinggi - y - h)), L.drawObject(nama), L.popGraphicsState(),
            L.pushGraphicsState(), L.setStrokingRgbColor(0.54, 0.58, 0.64), L.setLineWidth(cm(garis)),
            L.rectangle(cm(x - garis / 2), cm(tinggi - y - h - garis / 2), cm(w + garis), cm(h + garis)), L.stroke(), L.popGraphicsState(),
          );
        },
      };
    },
    halaman: () => (doc as PDFDocument).getPageCount(),
    selesai: async () => (await doc.save({ addDefaultPage: false, objectsPerTick: 1500 })) as Byte,
  };
};
