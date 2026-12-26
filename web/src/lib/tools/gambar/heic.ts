/* Membaca header HEIC (ISO 14496-12 dan 23008-12) tanpa membuka gambarnya: ukuran, orientasi, warna, dan salinan yang
   orientasinya dinetralkan. Pikselnya dibuka oleh browser bila bisa, atau oleh libheif (libheif.ts). */
import { letakOrientasi } from './exif';
import { adalahP3, lebar } from './icc';
import { GalatFile, latin, RUSAK, TERPOTONG, type Byte } from './jenis';

export interface Heic {
  /** ukuran tampil, sesudah dipotong dan diputar */
  w: number; h: number;
  /** ukuran tersimpan */
  w0: number; h0: number;
  /** orientasi yang masih harus diterapkan pada piksel dari `netral` */
  orient: number;
  bit: number;
  /** warnanya melebihi sRGB */
  p3: boolean;
  /** profil warna selain sRGB dan Display P3 */
  profilLain: boolean;
  /** 16 (PQ) atau 18 (HLG) bila gambar utamanya HDR; 0 bila biasa */
  hdr: number;
  /** warna primer nclx */
  primer: number;
  alfa: boolean;
  /** berisi lebih dari satu foto */
  banyak: boolean;
  /** Salinan tanpa putaran, agar putaran diterapkan tepat sekali apa pun perilaku pembukanya. null bila fotonya dicerminkan
      atau dipotong lewat properti yang tidak bisa dinetralkan: hanya libheif yang membukanya. */
  netral: (() => Byte) | null;
}

interface Kotak { t: string; p: number; e: number }
const GAMBAR = /^(hvc1|hev1|grid|iden|iovl|av01)$/;
/** irot dalam seperempat putaran berlawanan jarum jam menjadi orientasi EXIF. */
const PUTAR = [1, 8, 3, 6];

export const bacaHeic = (b: Byte): Heic => {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const rusak = () => new GalatFile(RUSAK);
  const kotak = (p: number, e: number, luar = false): Kotak[] => {
    const L: Kotak[] = [];
    while (p + 8 <= e) {
      let n = v.getUint32(p), k = 8;
      if (n === 1) { if (p + 16 > e) throw rusak(); n = Number(v.getBigUint64(p + 8)); k = 16; }
      if (!n) n = e - p;
      if (n < k) throw rusak();
      if (p + n > e) throw luar ? new GalatFile(TERPOTONG) : rusak();
      L.push({ t: latin(b, p + 4, p + 8), p: p + k, e: p + n });
      p += n;
    }
    if (luar && p < e) throw new GalatFile(TERPOTONG);
    return L;
  };
  const satu = (L: Kotak[], t: string): Kotak => { const k = L.find((x) => x.t === t); if (!k) throw rusak(); return k; };

  try {
    const luar = kotak(0, b.length, true);
    if (!luar.some((k) => k.t === 'meta') || !luar.some((k) => k.t === 'mdat')) throw new GalatFile(TERPOTONG);
    const meta = satu(luar, 'meta'), M = kotak(meta.p + 4, meta.e), iprp = satu(M, 'iprp');
    const P = kotak(iprp.p, iprp.e), ipco = satu(P, 'ipco'), sifat = kotak(ipco.p, ipco.e);
    const pitm = satu(M, 'pitm'), utama = b[pitm.p] ? v.getUint32(pitm.p + 4) : v.getUint16(pitm.p + 4);

    // jenis tiap item; item tersembunyi adalah petak atau lapisan bantu
    const iinf = satu(M, 'iinf'), jenis = new Map<number, string>(), tampak = new Set<number>();
    for (const k of kotak(iinf.p + (b[iinf.p] ? 8 : 6), iinf.e)) {
      const lebih = b[k.p] > 2 ? 2 : 0, id = lebih ? v.getUint32(k.p + 4) : v.getUint16(k.p + 4);
      jenis.set(id, latin(b, k.p + 8 + lebih, k.p + 12 + lebih));
      if (!(b[k.p + 3] & 1)) tampak.add(id);
    }
    const iref = M.find((k) => k.t === 'iref');
    let alfa = false;
    if (iref) for (const k of kotak(iref.p + 4, iref.e)) {
      const u = b[iref.p] ? 4 : 2, id = (p: number) => (u === 4 ? v.getUint32(p) : v.getUint16(p));
      if (k.t === 'thmb' || k.t === 'auxl') tampak.delete(id(k.p));
      if (k.t === 'auxl' && id(k.p + u + 2) === utama) alfa ||= alfaItem(id(k.p));
    }

    /** Properti milik satu item, menurut urutan penerapannya. */
    function milik(item: number): Kotak[] {
      for (const ipma of P.filter((k) => k.t === 'ipma')) {
        const besar = b[ipma.p] > 0, dua = !!(b[ipma.p + 3] & 1);
        let p = ipma.p + 8;
        for (let i = v.getUint32(ipma.p + 4); i > 0 && p < ipma.e; i--) {
          const id = besar ? v.getUint32(p) : v.getUint16(p), n = b[p += besar ? 4 : 2];
          p++;
          if (id === item) return Array.from({ length: n }, (_, j) => sifat[(dua ? v.getUint16(p + j * 2) & 0x7fff : b[p + j] & 0x7f) - 1]).filter(Boolean);
          p += n * (dua ? 2 : 1);
        }
      }
      return [];
    }
    function alfaItem(id: number): boolean { return milik(id).some((k) => k.t === 'auxC' && /auxid:1|alpha/.test(latin(b, k.p + 4, k.e))); }

    const S = milik(utama), ispe = satu(S, 'ispe'), irot = S.find((k) => k.t === 'irot'), pixi = S.find((k) => k.t === 'pixi'), clap = S.find((k) => k.t === 'clap');
    const w0 = v.getUint32(ispe.p + 4), h0 = v.getUint32(ispe.p + 8), sudut = irot ? b[irot.p] & 3 : 0;
    if (!w0 || !h0 || !GAMBAR.test(jenis.get(utama) ?? '')) throw rusak();
    const potong = (p: number) => Math.round(v.getUint32(p) / v.getUint32(p + 4));
    const [lw, lh] = clap ? [potong(clap.p), potong(clap.p + 8)] : [w0, h0];
    const [w, h] = sudut & 1 ? [lh, lw] : [lw, lh];
    if (!w || !h || w > w0 + h0 || h > w0 + h0) throw rusak();

    let icc: Uint8Array | null = null, primer = 1, hdr = 0;
    for (const k of S) if (k.t === 'colr') {
      if (latin(b, k.p, k.p + 4) === 'nclx') { primer = v.getUint16(k.p + 4); const t = v.getUint16(k.p + 6); hdr = t === 16 || t === 18 ? t : 0; } else icc = b.subarray(k.p + 4, k.e);
    }
    const profilLebar = !!icc && lebar(icc), polos = !S.some((k) => k.t === 'imir' || k.t === 'clap');
    return {
      w, h, w0, h0, orient: polos ? PUTAR[sudut] : 1, bit: pixi && b[pixi.p + 4] ? b[pixi.p + 5] : 8,
      p3: profilLebar || !!hdr || (!icc && primer === 12), profilLain: profilLebar && !adalahP3(icc!), hdr, primer, alfa,
      banyak: [...tampak].filter((id) => GAMBAR.test(jenis.get(id) ?? '')).length > 1,
      netral: polos ? () => {
        const c = b.slice(), iloc = M.find((k) => k.t === 'iloc');
        if (irot) c[irot.p] &= ~3;
        const exif = [...jenis].find(([, t]) => t === 'Exif')?.[0];
        const d = iloc && exif !== undefined ? letakItem(b, v, iloc, exif) : 0;
        if (d) { // 4 byte pertama: jarak ke awal blok TIFF
          const awal = d + 4 + v.getUint32(d), o = letakOrientasi(b.subarray(awal));
          if (o) { const le = b[awal] === 0x49; c[awal + o] = le ? 1 : 0; c[awal + o + 1] = le ? 0 : 1; }
        }
        return c;
      } : null,
    };
  } catch (e) {
    throw e instanceof GalatFile ? e : rusak(); // penunjuk yang keluar dari file
  }
};

/** Letak isi satu item di dalam file; 0 bila tidak tersimpan langsung sebagai satu potongan. */
const letakItem = (b: Byte, v: DataView, iloc: Kotak, item: number): number => {
  const ver = b[iloc.p], a = b[iloc.p + 4], c = b[iloc.p + 5], uJarak = a >> 4, uPanjang = a & 15, uDasar = c >> 4, uIndeks = ver ? c & 15 : 0;
  const angka = (p: number, n: number) => (n === 8 ? Number(v.getBigUint64(p)) : n === 4 ? v.getUint32(p) : 0);
  const uId = ver < 2 ? 2 : 4;
  let p = iloc.p + 6 + uId;
  for (let i = uId === 2 ? v.getUint16(iloc.p + 6) : v.getUint32(iloc.p + 6); i > 0 && p < iloc.e; i--) {
    const id = uId === 2 ? v.getUint16(p) : v.getUint32(p);
    p += uId;
    const cara = ver ? v.getUint16(p) & 15 : 0;
    p += ver ? 4 : 2;
    const dasar = angka(p, uDasar), n = v.getUint16(p + uDasar);
    p += uDasar + 2;
    if (id === item) return cara || n !== 1 ? 0 : dasar + angka(p + uIndeks, uJarak);
    p += n * (uIndeks + uJarak + uPanjang);
  }
  return 0;
};

/** BT.2020 ke Display P3, dalam cahaya linear. */
const KE_P3 = [1.34358, -0.28218, -0.0614, -0.0653, 1.07579, -0.01049, 0.00282, -0.0196, 1.01678];
const UTUH = [1, 0, 0, 0, 1, 0, 0, 0, 1];
/** Cahaya linear relatif terhadap putih biasa (203 nit) dari nilai PQ atau HLG 8 bit. */
const cahaya = (hdr: number) => Float32Array.from({ length: 256 }, (_, i) => {
  const e = i / 255;
  if (hdr === 18) return 1000 / 203 * ((e <= 0.5 ? e * e / 3 : (Math.exp((e - 0.55991073) / 0.17883277) + 0.28466892) / 12) ** 1.2);
  const x = e ** (1 / 78.84375);
  return 10000 / 203 * (Math.max(0, x - 0.8359375) / (18.8515625 - 18.6875 * x)) ** (1 / 0.1593017578125);
});
const LANGKAH = 4095;

/** Ubah piksel PQ atau HLG menjadi Display P3 biasa di tempatnya. Yang lebih terang daripada putih dipadatkan, bukan dipotong. */
export const sdr = (d: Uint8ClampedArray, hdr: number, primer: number): void => {
  const L = cahaya(hdr), m = primer === 9 ? KE_P3 : UTUH, K = 0.75;
  const kode = Uint8Array.from({ length: LANGKAH + 1 }, (_, i) => { const x = i / LANGKAH; return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)); });
  const jadi = (x: number) => kode[Math.max(0, x < K ? x : K + (1 - K) * (1 - Math.exp((K - x) / (1 - K)))) * LANGKAH + 0.5 | 0];
  for (let i = 0; i < d.length; i += 4) {
    const r = L[d[i]], g = L[d[i + 1]], b = L[d[i + 2]];
    d[i] = jadi(m[0] * r + m[1] * g + m[2] * b);
    d[i + 1] = jadi(m[3] * r + m[4] * g + m[5] * b);
    d[i + 2] = jadi(m[6] * r + m[7] * g + m[8] * b);
  }
};
