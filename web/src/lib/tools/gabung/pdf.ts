/* Membuka, memeriksa, dan menggabung PDF. Halaman disalin sebagai objek PDF: isi, gambar, dan font tidak digambar atau dikompres
   ulang. Yang tidak bisa ikut tanpa mengubah arti ditangani di sini: formulir dijadikan bagian halaman, tautan antarhalaman
   diarahkan ulang, lapisan tersembunyi dijaga, dan semua skrip dibuang. Dijalankan di Worker (lib/tools/gambar/proses.ts). */
import type { PDFArray, PDFDict, PDFDocument, PDFName, PDFObject, PDFPageLeaf, PDFRawStream, PDFRef, PDFString } from '@cantoo/pdf-lib';
import { BATAS_GABUNG } from '../gambar/batas';
import { GalatFile, latin, RUSAK, TERPOTONG, type Byte } from '../gambar/jenis';
import { susunPdf } from '../gambar/pdf';
import type { Gambar } from '../gambar/periksa';
import { cocokkan } from './sandi';

type Lib = typeof import('@cantoo/pdf-lib');

export interface InfoPdf {
  jenis: 'pdf'; halaman: number;
  /** sandi masih dibutuhkan; 'salah' bila yang baru dicoba keliru */
  minta?: 'sandi' | 'salah';
  /** sumbernya perlu sandi untuk dibuka */
  bersandi: boolean;
  /** salinan tanpa kunci di memori, supaya sandinya tidak perlu disimpan */
  isi?: Blob;
  catatan: string[];
}
export interface Sumber { L: Lib; doc: PDFDocument; daun: PDFDict[] }

const CETAK = 'Buka filenya, cetak ke PDF, lalu pilih hasil cetakannya di sini.';
const HILANG = `Isian formulir di PDF ini bisa hilang di file hasil. ${CETAK}`;
const BUKA = { updateMetadata: false, parseSpeed: 1500 };

/** Galat dari pustaka berarti filenya rusak, kecuali memori yang habis: itu bukan salah filenya. */
export const jaga = async <T>(f: () => Promise<T>): Promise<T> => {
  try {
    return await f();
  } catch (e) {
    if (e instanceof GalatFile || (e instanceof RangeError && /alloc|memory|array length/i.test(e.message))) throw e;
    throw new GalatFile(RUSAK);
  }
};

/** Penanda akhir file harus ada dan tidak diikuti objek lagi. PDF untuk web juga punya penanda di dekat awal. */
const terpotong = (b: Byte): boolean => {
  const T = 65536;
  for (let i = Math.max(0, b.length - T); ; i = Math.max(0, i - T)) {
    const s = new TextDecoder('latin1').decode(b.subarray(i, i + T + 32)), p = s.lastIndexOf('%%EOF');
    if (/\d+\s+\d+\s+obj\b/.test(p < 0 ? s : s.slice(p))) return true;
    if (p >= 0) return false;
    if (!i) return true;
  }
};

const nama = (L: Lib, d: PDFDict, k: string) => d.get(L.PDFName.of(k));
const isi = (L: Lib, d: PDFDict, k: string) => d.lookup(L.PDFName.of(k));
const kamus = (L: Lib, o?: PDFObject): PDFDict | undefined => (o instanceof L.PDFDict ? o : undefined);
const sub = (L: Lib, d: PDFDict | undefined, k: string) => kamus(L, d && isi(L, d, k));
const larik = (L: Lib, o?: PDFObject): PDFArray | undefined => (o instanceof L.PDFArray ? o : undefined);
const item = (L: Lib, o?: PDFObject): PDFDict[] => { const a = larik(L, o); return (a?.asArray() ?? []).map((_, i) => kamus(L, a!.lookup(i))).filter((x) => !!x); };
const angka = (L: Lib, d: PDFDict, k: string): number => { const n = isi(L, d, k); return n instanceof L.PDFNumber ? n.asNumber() : 0; };
const deret = (L: Lib, o?: PDFObject): number[] | null => {
  const a = larik(L, o), n = a?.asArray().map((_, i) => a.lookup(i)).map((x) => (x instanceof L.PDFNumber ? x.asNumber() : NaN));
  return n && n.length >= 4 && n.every(Number.isFinite) ? n : null;
};

const WARISAN = ['Resources', 'MediaBox', 'CropBox', 'Rotate'];
/** Semua halaman sesuai urutan, dengan sifat yang diwariskan dari pohonnya sudah ditulis di halaman itu sendiri. */
const halaman = (L: Lib, doc: PDFDocument): PDFDict[] => {
  const ctx = doc.context, H: PDFDict[] = [], lewat = new Set<PDFObject>();
  const ada = (o?: PDFObject) => { const x = o instanceof L.PDFRef ? ctx.lookup(o) : o; if (!x || x instanceof L.PDFInvalidObject) throw new GalatFile(RUSAK); return x; };
  const jalan = (o: PDFObject | undefined, atas: Map<string, PDFObject>) => {
    const d = kamus(L, ada(o));
    if (!d || lewat.has(d)) throw new GalatFile(RUSAK);
    lewat.add(d);
    const w = new Map(atas);
    for (const k of WARISAN) { const v = nama(L, d, k); if (v) w.set(k, v); }
    const anak = larik(L, isi(L, d, 'Kids'));
    if (anak) return anak.asArray().forEach((k) => jalan(k, w));
    for (const [k, v] of w) d.set(L.PDFName.of(k), v);
    if (!deret(L, isi(L, d, 'MediaBox'))) d.set(L.PDFName.of('MediaBox'), ctx.obj([0, 0, 612, 792]));
    // isi yang hilang akan menjadi halaman kosong tanpa galat
    const c = nama(L, d, 'Contents');
    if (c) { const x = ada(c); if (x instanceof L.PDFArray) x.asArray().forEach(ada); }
    H.push(d);
  };
  jalan(nama(L, doc.catalog, 'Pages'), new Map());
  if (!H.length) throw new GalatFile(RUSAK);
  return H;
};

/** Buang sisa penguncian sesudah pustaka membuka kuncinya. Tabel xref berupa aliran dan metadata tertentu tidak pernah dikunci;
    pustaka tetap mencoba membukanya, gagal, lalu menyimpan byte aslinya. Bila ikut ditulis, tabel lama itu menunjuk /Encrypt
    sehingga salinannya terbaca terkunci lagi. Objek lain yang gagal dibuka berarti isinya hilang, jadi filenya ditolak. */
const buangKunci = (L: Lib, doc: PDFDocument, kunci?: PDFObject) => {
  if (kunci instanceof L.PDFRef) doc.context.delete(kunci);
  for (const [r, o] of doc.context.enumerateIndirectObjects()) {
    if (!(o instanceof L.PDFInvalidObject)) continue;
    const b = new Uint8Array(o.sizeInBytes());
    o.copyBytesInto(b, 0);
    if (!/\/Type\s*\/(XRef|Metadata)\b/.test(latin(b, 0, 4096))) throw new GalatFile('Sebagian isi PDF ini tidak bisa dibuka kuncinya. Buka di aplikasi asalnya, lalu simpan tanpa sandi.');
    doc.context.delete(r);
  }
};

/** String yang dibuka kuncinya tersimpan apa adanya oleh pustaka, tanpa tanda lolos: "a(b" akan merusak file saat ditulis. */
const rapikanString = (L: Lib, doc: PDFDocument) => {
  const padat = new Set<number>();
  for (const [r, o] of doc.context.enumerateIndirectObjects()) {
    const jenis = o instanceof L.PDFRawStream ? String(isi(L, o.dict, 'Type')) : '';
    // wadah lama tidak berguna lagi, dan /XRef lama masih menunjuk kuncinya
    if (jenis === '/XRef' || jenis === '/ObjStm') doc.context.delete(r);
    if (!(o instanceof L.PDFRawStream) || jenis !== '/ObjStm') continue;
    // isi aliran objek tidak dikunci satu per satu, jadi string di dalamnya sudah benar
    const n = new TextDecoder('latin1').decode(L.decodePDFRawStream(o).decode().subarray(0, angka(L, o.dict, 'First'))).trim().split(/\s+/);
    for (let i = 0; i < n.length; i += 2) padat.add(Number(n[i]));
  }
  const hex = (s: PDFString) => L.PDFHexString.of(Array.from(s.asString(), (c) => (c.charCodeAt(0) & 255).toString(16).padStart(2, '0')).join(''));
  const jalan = (o: PDFObject) => {
    if (o instanceof L.PDFRawStream) jalan(o.dict);
    else if (o instanceof L.PDFDict) o.entries().forEach(([k, v]) => (v instanceof L.PDFString ? o.set(k, hex(v)) : jalan(v)));
    else if (o instanceof L.PDFArray) o.asArray().forEach((v, i) => (v instanceof L.PDFString ? o.set(i, hex(v)) : jalan(v)));
  };
  for (const [r, o] of doc.context.enumerateIndirectObjects()) {
    if (padat.has(r.objectNumber)) continue;
    if (o instanceof L.PDFString) doc.context.assign(r, hex(o));
    else jalan(o);
  }
};

/** Buka PDF yang tidak terkunci. */
export const bukaPdf = (b: Byte): Promise<Sumber> => jaga(async () => {
  if (terpotong(b)) throw new GalatFile(TERPOTONG);
  const L = await import('@cantoo/pdf-lib'), doc = await L.PDFDocument.load(b, BUKA);
  return { L, doc, daun: halaman(L, doc) };
});

/* ---------- anotasi dan formulir ---------- */

/** Nilai kolom formulir yang bisa diwariskan dari kolom induknya. */
const warisi = (L: Lib, d: PDFDict, k: string): PDFObject | undefined => {
  const lewat = new Set<PDFDict>();
  for (let x: PDFDict | undefined = d; x && !lewat.has(x); x = sub(L, x, 'Parent')) { lewat.add(x); const v = isi(L, x, k); if (v) return v; }
  return undefined;
};
const jenisAnot = (L: Lib, a: PDFDict) => String(isi(L, a, 'Subtype') ?? '');
const tersembunyi = (L: Lib, a: PDFDict) => !!(angka(L, a, 'F') & 0b100010);
/** Gambar anotasi yang sedang tampil, mis. kotak centang dalam keadaan tercentang. */
const tampilan = (L: Lib, a: PDFDict): PDFRawStream | undefined => {
  const n = isi(L, sub(L, a, 'AP') ?? a, 'N');
  if (n instanceof L.PDFRawStream) return n;
  const s = kamus(L, n), as = isi(L, a, 'AS'), v = s && as instanceof L.PDFName ? s.lookup(as) : undefined;
  return v instanceof L.PDFRawStream ? v : undefined;
};
const adaTulisan = (L: Lib, s: PDFRawStream) => /\bT[jJ]\b|\bDo\b|['"]\s/.test(new TextDecoder('latin1').decode(L.decodePDFRawStream(s).decode()));

/** Catatan formulir dan tanda tangan. Melempar bila ada isian yang tidak bisa dipastikan tetap terlihat. */
const periksaIsian = (L: Lib, doc: PDFDocument, daun: PDFDict[], utuh = false): string[] => {
  const F = sub(L, doc.catalog, 'AcroForm'), ulang = !!F && String(isi(L, F, 'NeedAppearances')) === 'true';
  if (!utuh && F && isi(L, F, 'XFA') && (!item(L, isi(L, F, 'Fields')).length || String(isi(L, doc.catalog, 'NeedsRendering')) === 'true')) throw new GalatFile(HILANG);
  let kolom = false, ttd = false;
  for (const d of daun)
    for (const a of item(L, isi(L, d, 'Annots'))) {
      if (jenisAnot(L, a) !== '/Widget') continue;
      const jenis = String(warisi(L, a, 'FT') ?? ''), v = warisi(L, a, 'V');
      if (jenis === '/Sig') { ttd ||= !!v; continue; }
      if (utuh) continue;
      kolom = true;
      if (tersembunyi(L, a) || !v) continue;
      const s = tampilan(L, a);
      if (jenis === '/Btn') {
        const as = isi(L, a, 'AS');
        if (as instanceof L.PDFName ? String(as) !== '/Off' && !s : String(v) !== '/Off' && !s) throw new GalatFile(HILANG);
        continue;
      }
      const kosong = (v instanceof L.PDFString || v instanceof L.PDFHexString) && !v.decodeText().trim();
      if (!kosong && (ulang || !s || !adaTulisan(L, s))) throw new GalatFile(HILANG);
    }
  return [
    kolom && 'Formulir isian: isinya tetap terlihat, tetapi tidak bisa diubah lagi di hasil.',
    ttd && 'Tanda tangan digital tidak berlaku lagi di hasil. Kirim juga file aslinya bila penerima perlu memeriksanya.',
  ].filter((s) => !!s) as string[];
};

/** `utuh`: dokumennya tidak disalin per halaman (Kunci PDF), jadi formulirnya tidak berubah. */
export const periksaPdf = (b: Byte, sandi?: string, utuh?: boolean): Promise<InfoPdf> => jaga(async () => {
  if (terpotong(b)) throw new GalatFile(TERPOTONG);
  const L = await import('@cantoo/pdf-lib');
  let doc = await L.PDFDocument.load(b, { ...BUKA, ignoreEncryption: true }), bersandi = false, salinan: Blob | undefined;
  if (doc.isEncrypted) {
    const T = doc.context.trailerInfo, enc = kamus(L, doc.context.lookup(T.Encrypt)), id = larik(L, doc.context.lookup(T.ID))?.lookup(0);
    if (!enc || !(id instanceof L.PDFString || id instanceof L.PDFHexString)) throw new GalatFile(RUSAK);
    bersandi = (await cocokkan(L, enc, id.asBytes(), '')) !== 'cocok';
    if (bersandi && (!sandi || (await cocokkan(L, enc, id.asBytes(), sandi)) === 'salah')) return { jenis: 'pdf', halaman: 0, minta: sandi ? 'salah' : 'sandi', bersandi, catatan: [] };
    doc = await L.PDFDocument.load(b, { ...BUKA, password: bersandi ? sandi : '' });
    buangKunci(L, doc, T.Encrypt);
    rapikanString(L, doc);
    salinan = new Blob([(await doc.save({ addDefaultPage: false, updateFieldAppearances: false, objectsPerTick: 1500 })) as Byte], { type: 'application/pdf' });
  }
  const daun = halaman(L, doc);
  return { jenis: 'pdf', halaman: daun.length, bersandi, isi: salinan, catatan: periksaIsian(L, doc, daun, utuh) };
});

/** Tujuan bernama ("bab3") menjadi tujuan langsung. Kuncinya byte nama dalam heksadesimal. */
const tujuanBernama = (L: Lib, doc: PDFDocument) => {
  const M = new Map<string, PDFObject>(), lewat = new Set<PDFDict>();
  const kunci = (o?: PDFObject) => (o instanceof L.PDFString || o instanceof L.PDFHexString ? o.asBytes().join() : o instanceof L.PDFName ? Array.from(o.decodeText(), (c) => c.charCodeAt(0)).join() : '');
  const jalan = (d?: PDFDict) => {
    if (!d || lewat.has(d)) return;
    lewat.add(d);
    const n = larik(L, isi(L, d, 'Names'));
    if (n) for (let i = 0; i + 1 < n.size(); i += 2) { const v = n.lookup(i + 1); if (v) M.set(kunci(n.lookup(i)), v); }
    item(L, isi(L, d, 'Kids')).forEach(jalan);
  };
  sub(L, doc.catalog, 'Dests')?.entries().forEach(([k, v]) => { const x = v instanceof L.PDFRef ? doc.context.lookup(v) : v; if (x) M.set(kunci(k), x); });
  jalan(sub(L, sub(L, doc.catalog, 'Names'), 'Dests'));
  return (o?: PDFObject): PDFArray | undefined => {
    const x = o && kunci(o) ? M.get(kunci(o)) : o;
    return larik(L, x) ?? larik(L, kamus(L, x) && isi(L, x as PDFDict, 'D'));
  };
};

/** Anotasi yang gambarnya dijadikan bagian halaman: kolom formulir, dan media yang bisa membawa skrip. */
const DIBEKUKAN = ['/Widget', '/Screen', '/RichMedia', '/3D', '/Movie'];
const BUANG = ['P', 'AA', 'PA', 'StructParent'];
/** Kunci halaman yang dibawa. Skrip, struktur, dan metadata milik dokumen asal tidak ikut. */
const KUNCI = ['Type', 'Resources', 'MediaBox', 'CropBox', 'BleedBox', 'TrimBox', 'ArtBox', 'Rotate', 'UserUnit', 'Contents', 'Group'];

/** Gambar anotasi di tempatnya (spesifikasi PDF 12.5.5): kotak BBox sesudah Matrix dipaskan ke Rect. */
const letakkan = (rect: number[], kotak: number[], m: number[]): number[] | null => {
  const X: number[] = [], Y: number[] = [];
  for (const x of [kotak[0], kotak[2]]) for (const y of [kotak[1], kotak[3]]) { X.push(m[0] * x + m[2] * y + m[4]); Y.push(m[1] * x + m[3] * y + m[5]); }
  const x = Math.min(...X), y = Math.min(...Y), w = Math.max(...X) - x, h = Math.max(...Y) - y;
  if (!w || !h) return null;
  const sx = Math.abs(rect[2] - rect[0]) / w, sy = Math.abs(rect[3] - rect[1]) / h;
  return [sx, 0, 0, sy, Math.min(rect[0], rect[2]) - x * sx, Math.min(rect[1], rect[3]) - y * sy];
};

/** Halaman siap salin: kunci yang perlu saja, formulir sudah menjadi isi halaman, tautan internal berisi nomor halaman asal. */
const siapkan = (S: Sumber, d: PDFDict, tujuan: (o?: PDFObject) => PDFArray | undefined, nomor: Map<PDFObject, number>): PDFPageLeaf => {
  const { L, doc } = S, ctx = doc.context, N = L.PDFName.of, M = new Map<PDFName, PDFObject>(), sisa: PDFObject[] = [], beku: [PDFRef, number[]][] = [];
  for (const k of KUNCI) { const v = nama(L, d, k); if (v) M.set(N(k), v); }
  M.set(N('Type'), N('Page'));

  /** Bersihkan anotasi; false bila tidak ikut. */
  const olah = (a: PDFDict): boolean => {
    const jenis = jenisAnot(L, a);
    if (DIBEKUKAN.includes(jenis)) {
      const s = tersembunyi(L, a) ? undefined : tampilan(L, a), rect = deret(L, isi(L, a, 'Rect')), kotak = s && deret(L, isi(L, s.dict, 'BBox'));
      const m = s && deret(L, isi(L, s.dict, 'Matrix')), cm = rect && kotak ? letakkan(rect, kotak, m?.length === 6 ? m : [1, 0, 0, 1, 0, 0]) : null;
      if (!s || !cm) return false;
      const k = new Map(s.dict.entries()), oc = nama(L, a, 'OC'), dr = nama(L, sub(L, doc.catalog, 'AcroForm') ?? a, 'DR');
      k.set(N('Type'), N('XObject')).set(N('Subtype'), N('Form'));
      if (oc) k.set(N('OC'), oc);
      if (!k.has(N('Resources')) && dr) k.set(N('Resources'), dr);
      beku.push([ctx.register(L.PDFRawStream.of(L.PDFDict.fromMapWithContext(k, ctx), s.contents)), cm]);
      return false;
    }
    for (const k of BUANG) a.delete(N(k));
    const aksi = sub(L, a, 'A'), apa = String(aksi ? isi(L, aksi, 'S') : '');
    a.delete(N('A'));
    if (jenis !== '/Link') return true;
    if (apa === '/URI') {
      const u = isi(L, aksi!, 'URI');
      const alamat = u instanceof L.PDFString || u instanceof L.PDFHexString ? u.decodeText().trim() : '';
      if (!alamat || (/^[a-z][a-z\d+.-]*:/i.test(alamat) && !/^(https?|mailto|tel|ftp):/i.test(alamat))) return false;
      a.set(N('A'), ctx.obj({ S: 'URI', URI: u! }));
      return true;
    }
    const t = tujuan(apa === '/GoTo' ? isi(L, aksi!, 'D') : isi(L, a, 'Dest')), ke = t && t.size() ? nomor.get(t.lookup(0)!) : undefined;
    if (ke === undefined) return false;
    a.set(N('Dest'), ctx.obj([ke, ...t!.asArray().slice(1)]));
    return true;
  };
  for (const x of larik(L, isi(L, d, 'Annots'))?.asArray() ?? []) { const a = kamus(L, x instanceof L.PDFRef ? ctx.lookup(x) : x); if (a && olah(a)) sisa.push(x); }
  if (sisa.length) M.set(N('Annots'), ctx.obj(sisa));

  if (beku.length) {
    // sumber daya bisa dipakai bersama halaman lain, jadi disalin sebelum ditambah
    const R = new Map(sub(L, d, 'Resources')?.entries() ?? []), X = new Map(kamus(L, ctx.lookup(R.get(N('XObject'))))?.entries() ?? []);
    let gambar = 'Q\n';
    beku.forEach(([ref, cm], i) => {
      let n = `Isian${i}`;
      while (X.has(N(n))) n += '_';
      X.set(N(n), ref);
      gambar += `q ${cm.map((v) => v.toFixed(5)).join(' ')} cm /${n} Do Q\n`;
    });
    R.set(N('XObject'), L.PDFDict.fromMapWithContext(X, ctx));
    M.set(N('Resources'), L.PDFDict.fromMapWithContext(R, ctx));
    const c = nama(L, d, 'Contents'), lama = larik(L, isi(L, d, 'Contents'))?.asArray() ?? (c ? [c] : []);
    M.set(N('Contents'), ctx.obj([ctx.register(ctx.stream('q\n')), ...lama, ctx.register(ctx.stream(gambar))]));
  }
  return L.PDFPageLeaf.fromMapWithContext(M, ctx, false);
};

/** Dokumen hasil yang diisi satu demi satu. File yang gagal tidak meninggalkan halaman apa pun. */
export const gabungan = async (maks = BATAS_GABUNG.halaman) => {
  const s = await susunPdf({ ukuran: 'a4', arah: 'otomatis', margin: 'kecil' }), { L, doc } = s, ctx = doc.context, N = L.PDFName.of;
  const lapis = { OCGs: [] as PDFObject[], OFF: [] as PDFObject[], Order: [] as PDFObject[], RBGroups: [] as PDFObject[], Locked: [] as PDFObject[], AS: [] as PDFObject[] };
  const muat = (n: number) => { if (s.halaman() + n > maks) throw new GalatFile(`Hasilnya maksimal ${maks} halaman. Kurangi file atau pilih sebagian halamannya.`); };

  /** Lapisan yang disembunyikan di file asal akan tampil bila daftarnya tidak ikut disalin. */
  const salinLapisan = (S: Sumber, salin: <T extends PDFObject>(o: T) => T) => {
    const P = sub(L, S.doc.catalog, 'OCProperties'), D = sub(L, P, 'D');
    if (!P) return;
    const isiLarik = (d: PDFDict | undefined, k: string) => (d && larik(L, isi(L, d, k))?.asArray()) || [];
    const semua = isiLarik(P, 'OCGs'), nyala = new Set(isiLarik(D, 'ON'));
    lapis.OCGs.push(...semua.map(salin));
    lapis.OFF.push(...(D && String(isi(L, D, 'BaseState')) === '/OFF' ? semua.filter((o) => !nyala.has(o)) : isiLarik(D, 'OFF')).map(salin));
    for (const k of ['Order', 'RBGroups', 'Locked', 'AS'] as const) lapis[k].push(...isiLarik(D, k).map(salin));
  };

  return {
    L, doc, halaman: s.halaman,
    gambar(g: Gambar) { muat(1); s.tambah(g); },
    /** Tambahkan halaman terpilih (nomor mulai dari 0; bawaan semua). Halaman yang sudah disalin tidak boleh disalin lagi dari `S`
        yang sama. `putar`: tambahan putaran per halaman terpilih. */
    pdf: (S: Sumber, pilih: number[] = S.daun.map((_, i) => i), denyut?: () => void, putar?: number[]) => jaga(async () => {
      muat(pilih.length);
      const tujuan = tujuanBernama(L, S.doc), nomor = new Map(S.daun.map((d, i) => [d as PDFObject, i]));
      const salin = L.PDFObjectCopier.for(S.doc.context, ctx).copy;
      const H = pilih.map((n, i) => {
        if (!S.daun[n]) throw new GalatFile(RUSAK);
        if (i % 25 === 0) denyut?.();
        const leaf = salin(siapkan(S, S.daun[n], tujuan, nomor));
        if (putar?.[i]) leaf.set(N('Rotate'), L.PDFNumber.of((((angka(L, leaf, 'Rotate') + putar[i]) % 360) + 360) % 360));
        return { n, leaf, ref: ctx.register(leaf) };
      });
      // nomor halaman asal di tautan menjadi halaman di hasil; tautan ke halaman yang tidak ikut dibuang
      const baru = new Map(H.map((h) => [h.n, h.ref]));
      for (const { leaf } of H) {
        const A = larik(L, isi(L, leaf, 'Annots')), T = A?.asArray().filter((x) => {
          const a = kamus(L, x instanceof L.PDFRef ? ctx.lookup(x) : x)!, t = larik(L, isi(L, a, 'Dest')), n = t?.lookup(0);
          if (!t || !(n instanceof L.PDFNumber)) return true;
          const ref = baru.get(n.asNumber());
          if (ref) t.set(0, ref);
          return !!ref;
        });
        if (A && T!.length < A.size()) leaf.set(N('Annots'), ctx.obj(T!));
      }
      salinLapisan(S, salin);
      for (const { leaf, ref } of H) doc.addPage(L.PDFPage.of(leaf, ref, doc));
    }),
    /** Byte hasil, sesudah dibuka kembali dan jumlah halamannya dicocokkan. */
    async selesai(): Promise<Byte> {
      if (lapis.OCGs.length) {
        const { OCGs, ...D } = lapis;
        doc.catalog.set(N('OCProperties'), ctx.obj({ OCGs, D }));
      }
      const b = await s.selesai();
      const utuh = latin(b, 0, 5) === '%PDF-' && (await bukaPdf(b).then((x) => x.daun.length === s.halaman(), (e) => { if (e instanceof GalatFile) return false; throw e; }));
      if (!utuh) throw new GalatFile('Hasilnya tidak lengkap, jadi tidak disimpan. Coba lagi dengan lebih sedikit halaman.');
      return b;
    },
  };
};
