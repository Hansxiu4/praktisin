/* Kompres PDF di Worker: hanya objek gambar yang diganti. Teks, garis, tautan, formulir, dan isi halaman tidak disentuh, jadi teks
   tetap bisa dipilih. Gambar yang tidak pasti aman diganti (CMYK, hitam putih 1 bit, bertopeng warna, sedikit warna) dibiarkan. */
import type { PDFDict, PDFObject, PDFRawStream, PDFRef } from '@cantoo/pdf-lib';
import { bukaPdf, jaga } from '../gabung/pdf';
import { GalatFile, latin, type Byte } from '../gambar/jenis';
import { bacaJpg } from '../gambar/jpg';
import { kodekan, lepas, perkecil, periksaHasil, TIDAK_SANGGUP, TIPE, type Kanvas } from '../gambar/kanvas';
import { uraikan } from './aliran';
import { MUTU, type HasilKecil, type MutuPdf } from './teks';
import { kali, SATU, telusuri, type M } from './ukuran';

const MAKS_PIKSEL = 50e6, SEDIKIT = 512;
type Konteks = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

const kanvas = (w: number, h: number): [Kanvas, Konteks] => {
  const k: Kanvas = typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(1, 1);
  k.width = w;
  k.height = h;
  const c = k.getContext('2d', { willReadFrequently: true }) as Konteks | null;
  if (!c) throw new GalatFile(TIDAK_SANGGUP);
  return [k, c];
};

/** Titik mentah 8 bit menjadi RGBA; null bila warnanya sedikit (tangkapan layar, diagram): JPG akan mengotori tepinya. */
export const keRgba = (b: Uint8Array, n: 1 | 3, piksel: number): Uint8ClampedArray<ArrayBuffer> | null => {
  if (b.length < piksel * n) return null;
  const o = new Uint8ClampedArray(piksel * 4), warna = new Set<number>();
  for (let i = 0, s = 0, t = 0; i < piksel; i++, s += n, t += 4) {
    const r = b[s], g = n === 3 ? b[s + 1] : r, u = n === 3 ? b[s + 2] : r;
    o[t] = r; o[t + 1] = g; o[t + 2] = u; o[t + 3] = 255;
    if (warna.size <= SEDIKIT) warna.add(r << 16 | g << 8 | u);
  }
  return warna.size > (n === 1 ? 64 : SEDIKIT) ? o : null;
};

export const kecilkanPdf = (b: Byte, mutu: MutuPdf, maju?: (i: number, total: number) => void): Promise<HasilKecil> => jaga(async () => {
  const { L, doc, daun } = await bukaPdf(b), ctx = doc.context, N = L.PDFName.of, { dpi, q } = MUTU[mutu];
  const kamus = (o?: PDFObject): PDFDict | undefined => { const x = o instanceof L.PDFRef ? ctx.lookup(o) : o; return x instanceof L.PDFDict ? x : undefined; };
  const angka = (d: PDFDict, k: string) => { const n = d.lookup(N(k)); return n instanceof L.PDFNumber ? n.asNumber() : 0; };
  const teks = (s: PDFObject | undefined): string => {
    if (s instanceof L.PDFArray) return s.asArray().map((_, i) => teks(s.lookup(i))).join('\n');
    if (!(s instanceof L.PDFRawStream)) return '';
    try { const u = uraikan(L, s); let t = ''; for (let i = 0; i < u.length; i += 32768) t += latin(u, i, Math.min(u.length, i + 32768)); return t; } catch { return ''; }
  };

  /* Ukuran tampil terbesar tiap gambar, dalam inci. */
  const tampil = new Map<PDFRef, [number, number]>();
  let langkah = 0;
  const jelajah = (isi: string, sumber: PDFDict | undefined, m: M, dalam: number) => {
    const X = kamus(sumber?.get(N('XObject')));
    if (!X || dalam > 12 || ++langkah > 200000) return;
    telusuri(isi, m, (nama, u) => {
      const ref = X.get(N(nama)), s = ref instanceof L.PDFRef ? ctx.lookup(ref) : ref;
      if (!(s instanceof L.PDFRawStream)) return;
      const jenis = String(s.dict.lookup(N('Subtype')));
      if (jenis === '/Form') {
        const x = s.dict.lookup(N('Matrix')), mx = x instanceof L.PDFArray && x.size() === 6 ? (x.asArray().map((_, i) => { const v = x.lookup(i); return v instanceof L.PDFNumber ? v.asNumber() : 0; }) as M) : SATU;
        jelajah(teks(s), kamus(s.dict.get(N('Resources'))) ?? sumber, kali(mx, u), dalam + 1);
      } else if (jenis === '/Image' && ref instanceof L.PDFRef) {
        const [w, h] = tampil.get(ref) ?? [0, 0];
        tampil.set(ref, [Math.max(w, Math.hypot(u[0], u[1]) / 72), Math.max(h, Math.hypot(u[2], u[3]) / 72)]);
      }
    });
  };
  for (const [i, d] of daun.entries()) {
    const uu = angka(d, 'UserUnit') || 1;
    if (i % 20 === 0) maju?.(0, 1);
    jelajah(teks(d.lookup(N('Contents'))), kamus(d.get(N('Resources'))), [uu, 0, 0, uu, 0, 0], 0);
  }

  /** Jumlah warna dasar bila ruang warnanya bisa ditulis ulang sebagai RGB; 0 bila tidak. */
  const komponen = (o: PDFObject | undefined): 0 | 1 | 3 => {
    const s = String(o);
    if (s === '/DeviceRGB') return 3;
    if (s === '/DeviceGray') return 1;
    if (!(o instanceof L.PDFArray)) return 0;
    const jenis = String(o.lookup(0)), p = o.lookup(1);
    if (jenis === '/CalRGB') return 3;
    return jenis === '/ICCBased' && p instanceof L.PDFRawStream && angka(p.dict, 'N') === 3 ? 3 : 0;
  };

  const semua = ctx.enumerateIndirectObjects().filter(([, o]) => o instanceof L.PDFRawStream && String(o.dict.lookup(N('Subtype'))) === '/Image');
  const topeng = new Set<PDFObject>(semua.flatMap(([, o]) => ['SMask', 'Mask'].map((k) => (o as PDFRawStream).dict.get(N(k)))).filter((x) => !!x) as PDFObject[]);
  const calon = semua.filter(([r]) => !topeng.has(r));
  let diganti = 0, bisa = 0;
  for (const [i, [ref, obj]] of calon.entries()) {
    maju?.(i, calon.length);
    if (!(obj instanceof L.PDFRawStream)) continue;
    const d = obj.dict, w = angka(d, 'Width'), h = angka(d, 'Height'), F = d.lookup(N('Filter')), saring = F instanceof L.PDFArray ? (F.size() === 1 ? String(F.lookup(0)) : '') : String(F);
    const n = komponen(d.lookup(N('ColorSpace'))), asal = obj.getContents() as Byte, sm = d.lookup(N('SMask'));
    if (!n || !w || !h || w * h > MAKS_PIKSEL || w * h < 4096 || angka(d, 'BitsPerComponent') !== 8 || d.has(N('Mask')) || d.has(N('Decode')) || String(d.lookup(N('ImageMask'))) === 'true') continue;
    if (sm instanceof L.PDFRawStream && sm.dict.has(N('Matte'))) continue;
    let k: Kanvas | null = null;
    try {
      if (saring === '/DCTDecode') {
        if (d.has(N('DecodeParms'))) continue;
        const j = bacaJpg(asal);
        if (j.komp !== n || j.w !== w || j.h !== h) continue;
        // pembaca PDF memakai ruang warna milik PDF, bukan profil atau putaran di dalam JPG-nya
        const polos = j.bagian.filter((s) => !(s[0] === 0xff && s[1] === 0xe2));
        const g = await createImageBitmap(new Blob(polos, { type: TIPE.jpg }), { imageOrientation: 'none', colorSpaceConversion: 'none' });
        const [kk, c] = kanvas(w, h);
        k = kk;
        if (g.width === w && g.height === h) c.drawImage(g, 0, 0);
        g.close();
      } else if (saring === '/FlateDecode' || saring === '/LZWDecode') {
        const p = keRgba(uraikan(L, obj), n, w * h);
        if (!p) continue;
        const [kk, c] = kanvas(w, h);
        k = kk;
        c.putImageData(new ImageData(p, w, h), 0, 0);
      } else continue;
      // canvas yang melewati batas perangkat tetap kosong tanpa galat
      const ujung = (k.getContext('2d') as Konteks).getImageData(w - 1, h - 1, 1, 1).data[3];
      if (ujung !== 255) throw new GalatFile(TIDAK_SANGGUP);
      const t = tampil.get(ref), s = t && t[0] && t[1] ? Math.max(t[0] * dpi / w, t[1] * dpi / h) : 1;
      let lw = w, lh = h;
      if (s < 0.9) {
        lw = Math.max(1, Math.round(w * s));
        lh = Math.max(1, Math.round(h * s));
        const kecil = perkecil(k, lw, lh, false);
        lepas(k);
        k = kecil;
      }
      const blob = await kodekan(k, TIPE.jpg, q);
      await periksaHasil(blob, 'jpg', lw, lh);
      bisa++;
      const isi = new Uint8Array(await blob!.arrayBuffer());
      if (isi.length > asal.length * 0.9) continue;
      const baru = d.clone(ctx);
      for (const x of ['DecodeParms', 'Length', 'Metadata']) baru.delete(N(x));
      baru.set(N('Width'), L.PDFNumber.of(lw));
      baru.set(N('Height'), L.PDFNumber.of(lh));
      baru.set(N('Filter'), N('DCTDecode'));
      if (n === 1) baru.set(N('ColorSpace'), N('DeviceRGB')); // canvas selalu menulis tiga warna; abu-abu tetap abu-abu
      ctx.assign(ref, L.PDFRawStream.of(baru, isi));
      diganti++;
    } catch (e) {
      if (e instanceof RangeError) throw e;
      // gambar yang tidak bisa dibuka tetap seperti aslinya
    } finally {
      if (k) lepas(k);
    }
  }
  const halaman = daun.length, sama = { blob: null, halaman, sebelum: b.length, diganti: 0, gambar: calon.length, bisa };
  const jadi = (await doc.save({ addDefaultPage: false, updateFieldAppearances: false, objectsPerTick: 1500 })) as Byte;
  if (jadi.length > b.length * 0.98) return sama;
  if ((await bukaPdf(jadi)).daun.length !== halaman) throw new GalatFile('Hasilnya tidak lengkap, jadi tidak disimpan. File aslimu tidak berubah.');
  return { ...sama, blob: new Blob([jadi], { type: 'application/pdf' }), diganti };
});
