/* Potongan tata letak yang dipakai bersama: kepala dokumen, tabel item, total, tanda tangan, kop surat. */
import { calc, type CalcResult } from '@/lib/engine/calc';
import { mix, readable } from '@/lib/engine/color';
import type { Cell, Doc, DocData, ImageValue, TableCol, TextOpts } from '@/lib/engine/doc';
import { date, money, qty } from '@/lib/engine/format';
import { lines } from './shared';
import type { StyleKey } from './types';

export { date, money, qty, mix, readable, calc, lines };

/* ---------- Teks yang selalu muat ----------
   Urutannya: satu baris seperti rancangan (sama persis dengan d.fit atau d.text), lalu dibungkus, lalu dikecilkan
   sampai Z_MIN. Tidak pernah memotong isi. */

/** Ukuran huruf terkecil yang masih terbaca untuk teks yang dibungkus. */
const Z_MIN = 7.5;
/** Jarak mendatar terkecil antara dua teks yang sebaris. */
const JARAK = 6;

type Huruf = Pick<TextOpts, 'b' | 'f' | 'ls'> & { z: number };
/** Baris siap gambar: isi, ukuran huruf, jarak antarbaris, dan tinggi tambahan dibanding satu baris. */
export interface Baris { L: string[]; z: number; lh: number; extra: number }

const baris = (L: string[], z: number): Baris => ({ L, z, lh: z * 1.35, extra: (L.length - 1) * z * 1.35 });
const lebarKata = (d: Doc, s: string, z: number, o: Huruf) => Math.max(0, ...s.split(/\s/).map((k) => d.width(k, z, o.b || 400, o.f || d.font)));

/** Susun teks dalam lebar w. lega: kelebihan lebar yang diabaikan (jarak antarkolom). tetap: jangan mengecilkan satu
    baris, langsung dibungkus (untuk teks yang aslinya d.text). */
export const pas = (d: Doc, raw: unknown, w: number, o: Huruf & { tetap?: boolean; max?: number; lega?: number }): Baris => {
  const f = o.f || d.font, b = o.b || 400, s = d.clean(raw, f, b), muat = (z: number) => d.width(s, z, b, f, o.ls || 0) <= w;
  let z = o.z;
  if (!o.tetap) while (z > 7 && !muat(z)) z -= 0.5;
  if (d.width(s, z, b, f, o.ls || 0) <= w + (o.lega || 0)) return baris([s], z);
  /* "Kota, 30 September 2027": tanggal dijaga utuh di barisnya sendiri */
  const t = /^(.+,) (\d{1,2} \S+ \d{4})$/.exec(s);
  const bungkus = (q: number) => (t ? [...d.wrap(t[1], w, q, b, f), t[2]] : d.wrap(s, w, q, b, f));
  const max = o.max || 3;
  /* dua baris yang sedikit lebih kecil lebih rapi daripada satu kata yang tertinggal di baris ketiga */
  for (const [n, utuh, min] of [[Math.min(2, max), true, o.z * 0.85], [max, true, 0], [max, false, 0]] as const)
    for (z = o.z; z >= Math.max(Z_MIN, min); z -= 0.5) if (bungkus(z).length <= n && (!utuh || lebarKata(d, s, z, o) <= w)) return baris(bungkus(z), z);
  z = Math.min(o.z, Z_MIN);
  return baris(bungkus(z), z);
};

export const tulis = (d: Doc, B: Baris, x: number, y: number, o: TextOpts = {}): number => {
  B.L.forEach((l, i) => d.text(l, x, y + i * B.lh, { ...o, z: B.z }));
  return B.extra;
};

/** pas + tulis; mengembalikan tinggi tambahan. */
export const muat = (d: Doc, s: unknown, x: number, y: number, w: number, o: TextOpts & Huruf & { tetap?: boolean }): number => tulis(d, pas(d, s, w, o), x, y, o);

/** Ukuran huruf paragraf agar paling banyak max baris (tidak kurang dari Z_MIN). */
export const zPar = (d: Doc, s: unknown, w: number, max: number, o: Huruf): number => {
  let z = o.z;
  while (z - 0.5 >= Z_MIN && d.wrap(s, w, z, o.b || 400, o.f || d.font).length > max) z -= 0.5;
  return z;
};

interface PartyOpts { y?: number; a?: 'r'; lc?: string; nc?: string; c?: string }
export const party = (d: Doc, label: string, name: string, ls: string[], x: number, w: number, o: PartyOpts = {}): number => {
  let y = o.y ?? d.y;
  d.text(label, o.a === 'r' ? x + w : x, y + 8, { z: 8.8, c: o.lc || d.mute, a: o.a });
  y += 14;
  if (name) y = d.par(name, x, y, w, { z: 11.5, b: 700, c: o.nc || d.ink, a: o.a, lh: 15.5 }) + 2;
  for (const l of ls) y = d.par(l, x, y, w, { z: 9.4, lh: 13.8, a: o.a, c: o.c || d.body });
  return y;
};

export const metaRows = (d: Doc, ms: [string, string][], x: number, w: number, y: number): number => {
  for (const [l, v] of ms) {
    d.text(l, x, y + 9.4, { z: 9.4, c: d.mute });
    y = d.par(v, x + w * 0.42, y, w * 0.58, { z: 9.4, b: 700, c: d.ink, lh: 13.6, a: 'r' }) + 4;
  }
  return y;
};

export const contact = (x: DocData): string[] => lines(x.bizAddr, [x.bizPhone, x.bizEmail].filter(Boolean).join('  •  '));

export interface ToBlock { label: string; name: string; lines: string[] }
interface HeadOpts { title: string; no?: string; info?: string[]; to?: ToBlock | null; metas?: [string, string][] }

/** Logo lebar menyisakan kolom identitas yang sempit. Bila nama dan alamat panjang membuat kepala dokumen memakan lebih
    dari 38% tinggi kertas, logonya dikecilkan. */
const logoMuat = (d: Doc, lh: number, sisa: (h: number) => number): number => {
  const k = d.W < 500 ? 0.74 : 1, x = d.data;
  const tinggi = (h: number) => { const w = Math.max(20, sisa(h)); return d.wrap(x.biz, w, 15 * k, 700).length * 19 * k + contact(x).flatMap((s) => d.wrap(s, w, 9)).length * 13; };
  let h = lh;
  while (h > 20 && tinggi(h) > d.H * 0.38) h -= 4;
  return h;
};

/** Kepala dokumen bisnis dalam lima gaya. */
export function head(d: Doc, st: StyleKey, o: HeadOpts): void {
  const x = d.data, m = d.m, W = d.W, iw = d.iw, k = W < 500 ? 0.74 : 1, L = x.logo, name = x.biz, info = o.info || contact(x), hf = d.hf || d.font;
  let lh = (d.cfg.logoSize || 44) * k;
  const to = o.to || null, metas = o.metas || [];
  if (st === 'corporate') {
    const nw = iw * 0.56, lebarLogo = (h: number) => (L ? (L.src ? Math.min(L.w * Math.min(h / L.h, 1e9), h * 3.2) : h) + 16 : 0);
    lh = logoMuat(d, lh, (h) => nw - lebarLogo(h));
    const lw = lebarLogo(lh);
    const nl = d.wrap(name, nw - lw, 15 * k, 700);
    const il = info.flatMap((s) => d.wrap(s, nw - lw, 9));
    const no = pas(d, o.no, iw * 0.4, { z: 10.5 * k });
    const hh = Math.max(Math.max(L ? lh : 0, nl.length * 19 * k + il.length * 13, 44) + 48 * k, no.extra ? 78 * k + no.extra : 0);
    d.rect(0, 0, W, hh, { fill: d.accent });
    let y = 24 * k;
    if (L) d.logo(L, m, y, lh, { inv: !L.src, plate: !!L.src });
    y = d.par(name, m + lw, y, nw - lw, { z: 15 * k, b: 700, c: d.on, lh: 19 * k }) + 2;
    for (const s of info) y = d.par(s, m + lw, y, nw - lw, { z: 9, lh: 13, c: mix(d.on, d.accent, 0.14) });
    d.fit(o.title, W - m, 24 * k + 22 * k, iw * 0.4, { z: 27 * k, b: 700, c: d.on, a: 'r', f: hf });
    if (o.no) tulis(d, no, W - m, 24 * k + 40 * k, { c: mix(d.on, d.accent, 0.14), a: 'r' });
    d.y = hh + 26 * k;
  } else if (st === 'modern') {
    const strip = () => d.rect(0, 0, 9, d.H, { fill: d.accent });
    strip();
    d.onPage = strip;
    const half = iw * 0.47;
    let a = m;
    d.fit(o.title, m, a + 27 * k, half, { z: 32 * k, b: 700, c: d.at, f: hf });
    const extra = o.no ? muat(d, o.no, m, a + 45 * k, half, { z: 11 * k, c: d.mute }) : 0;
    a += 54 * k + extra;
    let y = m - 2;
    if (L) { d.logo(L, W - m, y, lh, { a: 'r' }); y += lh + 8; }
    y = d.par(name, W - m - half, y, half, { z: 12, b: 700, c: d.ink, lh: 16, a: 'r' });
    for (const s of info) y = d.par(s, W - m - half, y, half, { z: 9, lh: 13, a: 'r', c: d.mute });
    d.y = Math.max(a, y) + 20 * k;
  } else if (st === 'classic') {
    let y = m - 6;
    if (L) { d.logo(L, W / 2, y, lh, { a: 'c' }); y += lh + 8; }
    y = d.par(name, m, y, iw, { z: 19 * k, b: 700, c: d.ink, lh: 25 * k, a: 'c', f: hf });
    for (const s of info) y = d.par(s, m, y, iw, { z: 9, lh: 13, a: 'c' });
    y += 8;
    d.ln(m, y, W - m, y, d.at, 1.6);
    d.ln(m, y + 3.5, W - m, y + 3.5, d.at, 0.6);
    y += 30 * k;
    d.text(o.title.toUpperCase(), W / 2, y, { z: 15 * k, b: 700, c: d.at, a: 'c', ls: 2.2, f: hf });
    const extra = o.no ? muat(d, 'Nomor: ' + o.no, W / 2, y + 16, iw, { z: 9.5, a: 'c', tetap: true }) : 0;
    d.y = y + (o.no ? 34 : 20) + extra;
  } else if (st === 'elegant') {
    let y = m - 4;
    if (L) { d.logo(L, W / 2, y, lh * 0.9, { a: 'c' }); y += lh * 0.9 + 12; }
    y = d.par(name, m, y, iw, { z: 12, b: 700, c: d.ink, lh: 16, a: 'c' });
    for (const s of info) y = d.par(s, m, y, iw, { z: 9, lh: 13, a: 'c', c: d.mute });
    y += 16 * k;
    d.ln(m, y, W - m, y, mix(d.accent, '#FFFFFF', 0.45), 0.7);
    y += 36 * k;
    d.text(o.title, W / 2, y, { z: 29 * k, c: d.at, a: 'c', f: 'playfair' });
    const extra = o.no ? muat(d, o.no, W / 2, y + 18, iw, { z: 9.5, a: 'c', c: d.mute, tetap: true }) : 0;
    y += (o.no ? 34 : 20) + extra;
    d.ln(m, y, W - m, y, mix(d.accent, '#FFFFFF', 0.45), 0.7);
    d.y = y + 20 * k;
  } else {
    /* minimal */
    let y = m, lw = 0;
    const half = iw * 0.56;
    if (L) {
      lh = logoMuat(d, lh, (h) => half - 12 - (L.src ? L.w * Math.min(h / L.h, (h * 3.2) / L.w) : h));
      lw = d.logo(L, m, y, lh) + 12;
    }
    y = d.par(name, m + lw, y, half - lw, { z: 13 * k + 1, b: 700, c: d.ink, lh: 18 * k + 1 });
    for (const s of info) y = d.par(s, m + lw, y, half - lw, { z: 9, lh: 13, c: d.mute });
    d.fit(o.title, W - m, m + 22 * k, iw * 0.4, { z: 27 * k, b: 700, c: d.ink, a: 'r', f: hf });
    const extra = o.no ? muat(d, o.no, W - m, m + 39 * k, iw * 0.4, { z: 10.5 * k, c: d.at, b: 700, a: 'r' }) : 0;
    d.y = Math.max(y, m + (L ? lh : 44 * k), extra ? m + 44 * k + extra : 0) + 22 * k;
    d.ln(m, d.y, W - m, d.y);
    d.y += 20 * k;
  }
  if (to || metas.length) {
    const y0 = d.y;
    if (st === 'modern') {
      /* panel lembut */
      const pad = 15, idx = d.pages[0].length, wL = iw * 0.5 - pad * 1.5, wR = iw * 0.5 - pad * 1.5;
      const a = to ? party(d, to.label, to.name, to.lines, m + pad, wL, { y: y0 + pad }) : y0;
      const b = metaRows(d, metas, m + iw / 2 + pad / 2, wR, y0 + pad + 2);
      const h = Math.max(a, b) - y0 + pad - 2;
      d.pages[0].splice(idx, 0, { t: 'r', x: m, y: y0 + d.oy, w: iw, h, fill: d.tint, r: 9 } as never);
      d.y = y0 + h + 22 * k;
    } else {
      const wl = iw * 0.5;
      const a = to ? party(d, to.label, to.name, to.lines, m, wl - 14, { y: y0 }) : y0;
      const b = metaRows(d, metas, m + iw * 0.56, iw * 0.44, y0);
      d.y = Math.max(a, b) + 20 * k;
    }
  }
}

export const kindOf = (st: StyleKey): string => ({ corporate: 'fill', modern: 'soft', classic: 'grid', formal: 'grid' } as Record<string, string>)[st] || 'line';

/** Kolom angka tidak boleh terbelah di tengah nominal: bila tidak muat, kolom itu dilebarkan dari kolom nama, lalu
    hurufnya dikecilkan. Isian yang sudah muat memakai kolom dan sel apa adanya. */
export const kolomAngka = (d: Doc, cols: TableCol[], rows: Cell[][], angka: number[], nama: number, kind: string, z0: number): { cols: TableCol[]; rows: Cell[][] } => {
  const sum = cols.reduce((a, c) => a + c.w, 0), last = cols.length - 1, open = kind === 'line';
  const cw = cols.map((c) => (c.w / sum) * d.iw), pad = (i: number) => (open && i === 0 ? 0 : 7) + (open && i === last ? 0 : 7);
  const isiSel = (c: Cell) => (typeof c === 'object' && c && !Array.isArray(c) ? c : { s: String(c ?? '') });
  /* satuan ("pcs") boleh turun baris, angkanya tidak */
  const perlu = (i: number, z: number) => Math.max(0, ...rows.map((r) => { const c = isiSel(r[i]); return d.width(d.clean(c.s, d.font, c.b || 400).split(' ')[0], z, c.b || 400); })) + pad(i) + 0.01;
  if (angka.every((i) => perlu(i, z0) <= cw[i] + 0.01)) return { cols, rows };
  for (let z = z0; ; z -= 0.5) {
    const w = cw.map((v, i) => (angka.includes(i) ? Math.max(perlu(i, z), Math.min(v, d.iw * 0.14)) : v));
    w[nama] = d.iw - w.reduce((a, v, i) => a + (i === nama ? 0 : v), 0);
    if (w[nama] >= d.iw * 0.27 || (z - 0.5 < Z_MIN && w[nama] >= 50)) return { cols: cols.map((c, i) => ({ ...c, w: w[i] })), rows: rows.map((r) => r.map((c, i) => (angka.includes(i) ? { ...isiSel(c), z } : c))) };
    if (z - 0.5 < Z_MIN) return { cols, rows };
  }
};

export function itemTable(d: Doc, st: StyleKey, o: { nm?: string } = {}): { c: CalcResult; cur: string } {
  const x = d.data, cur = x.cur || 'IDR', c = calc(x, cur), mini = d.W < 500;
  const items = ((x.items || []) as DocData[]).filter((i) => i.name || +i.price);
  const cols: TableCol[] = mini
    ? [{ l: 'Barang', w: 44 }, { l: 'Jumlah', w: 19, a: 'r' }, { l: 'Harga', w: 26, a: 'r' }, { l: 'Total', w: 28, a: 'r' }]
    : [{ l: 'No.', w: 8 }, { l: o.nm || 'Barang atau jasa', w: 43 }, { l: 'Jumlah', w: 14, a: 'r' }, { l: 'Harga satuan', w: 20, a: 'r' }, { l: 'Total', w: 21, a: 'r' }];
  const rows: Cell[][] = items.map((i, n) => {
    const cells: Cell[] = [
      [{ s: i.name || '—', b: 700, c: d.ink }, i.desc ? { s: i.desc, c: d.mute } : ''],
      qty(i.qty) + (i.unit ? ' ' + i.unit : ''),
      money(i.price, cur),
      { s: money(calc({ items: [i] }, cur).sub, cur), b: 700, c: d.ink },
    ];
    return mini ? cells : [String(n + 1), ...cells];
  });
  const kind = kindOf(st), z = mini ? 8.6 : 9.5, T = kolomAngka(d, cols, rows, mini ? [1, 2, 3] : [2, 3, 4], mini ? 0 : 1, kind, z);
  d.table({ cols: T.cols, rows: rows.length ? T.rows : [mini ? ['Belum ada item', '', '', ''] : ['', 'Belum ada item', '', '', '']], kind, z });
  d.y += 14;
  return { c, cur };
}

/** Label total yang panjang (nama pajak atau biaya) dibungkus di samping nominalnya, atau di atasnya bila sisanya sempit. */
const susunTotal = (d: Doc, st: StyleKey, rows: [string, string][], big: [string, string], o: { w?: number }) => {
  const w = o.w || Math.min(238, d.iw * 0.62), box = st === 'corporate' || st === 'modern', dalam = w - (box ? 24 : 0);
  const R = rows.map(([l, v]) => {
    const sisa = dalam - d.width(d.clean(v), 9.3) - JARAK, satu = d.width(d.clean(l), 9.3) <= sisa, atas = !satu && sisa < 72;
    const B = pas(d, l, atas ? dalam : sisa, { z: 9.3, tetap: true });
    return { B, v, turun: atas ? B.extra + 13 : 0, h: 18 + B.extra + (atas ? 13 : 0) };
  });
  const T = pas(d, big[1], Math.min(w * (box ? 0.6 : 0.66), dalam - d.width(big[0], 10, 700) - JARAK), { z: box ? 14 : 15, b: 700 });
  return { w, box, R, T, h: R.reduce((a, r) => a + r.h, 0) + 40 + T.extra };
};
export const totalsH = (d: Doc, st: StyleKey, rows: [string, string][], big: [string, string], o: { w?: number } = {}): number => susunTotal(d, st, rows, big, o).h;

export function totals(d: Doc, st: StyleKey, rows: [string, string][], big: [string, string], o: { w?: number } = {}): number {
  const { w, box, R, T, h } = susunTotal(d, st, rows, big, o), x = d.W - d.m - w;
  d.need(h);
  let y = d.y;
  for (const r of R) {
    tulis(d, r.B, x + (box ? 12 : 0), y + 11, { c: d.mute });
    d.text(r.v, x + w - (box ? 12 : 0), y + 11 + r.turun, { z: 9.3, a: 'r', c: d.ink });
    y += r.h;
  }
  y += 3;
  if (box) {
    const f = st === 'corporate';
    d.rect(x, y, w, 33 + T.extra, { fill: f ? d.accent : d.tint2, r: 7 });
    const c = f ? d.on : readable(mix(d.accent, '#0F172A', 0.35));
    d.text(big[0], x + 12, y + 21, { z: 10, b: 700, c });
    tulis(d, T, x + w - 12, y + 21.5, { b: 700, a: 'r', c });
    y += 33 + T.extra;
  } else {
    d.ln(x, y, x + w, y, d.ink, 1.2);
    d.text(big[0], x, y + 20, { z: 10, b: 700, c: d.ink });
    tulis(d, T, x + w, y + 21, { b: 700, a: 'r', c: d.at });
    y += 30 + T.extra;
    if (st === 'classic') d.ln(x, y, x + w, y, d.ink, 0.6);
  }
  return y;
}

export const sumRows = (x: DocData, c: CalcResult, cur: string): [string, string][] => {
  const r: [string, string][] = [['Subtotal', money(c.sub, cur)]];
  if (c.disc) r.push([x.discType === 'nominal' ? 'Diskon' : `Diskon (${qty(x.disc)}%)`, '-' + money(c.disc, cur)]);
  if (x.taxOn) r.push([`${x.taxName || 'Pajak'} (${qty(x.tax)}%)`, money(c.tax, cur)]);
  if (c.fee) r.push([x.feeName || 'Biaya tambahan', money(c.fee, cur)]);
  return r;
};

export const heading = (d: Doc, s: string, h = 40): void => {
  d.need(h);
  d.text(s, d.m, d.y + 10, { z: 9.5, b: 700, c: d.ink });
  d.y += 17;
};

interface SignOpts { left?: boolean; pre?: string; pre2?: string; name?: string; role?: string; img?: ImageValue | null; w?: number; x?: number; y?: number; gap?: number; /** jumlah baris nama yang diutamakan (bawaan 3) */ max?: number }
/** Baris teks area tanda tangan; pre, nama, dan jabatan yang panjang dibungkus, bukan dipotong. */
const susunTtd = (d: Doc, o: SignOpts) => {
  const w = o.left ? d.iw : o.w || 190, tetap = o.left;
  const pre = pas(d, o.pre, w, { z: 9.5, tetap: true, lega: 1.2 }), pre2 = pas(d, o.pre2, w, { z: 9.5, tetap: true, lega: 1.2 });
  const name = pas(d, o.name, w, { z: 10, b: 700, tetap, max: o.max, lega: 1 }), role = pas(d, o.role, w, { z: 9, lega: 1 });
  return { w, pre, pre2, name, role, atas: pre.extra + pre2.extra, extra: pre.extra + pre2.extra + name.extra + role.extra };
};
/** Tinggi tambahan area tanda tangan akibat teks yang terbungkus: atas (sebelum tanda tangan) dan seluruhnya (0 bila muat). */
export const signExtra = (d: Doc, o: SignOpts): { atas: number; extra: number } => susunTtd(d, o);

export function sign(d: Doc, o: SignOpts): number {
  const T = susunTtd(d, o);
  if (o.left) {
    d.text(o.pre, d.m, d.y + 10, { z: 9.5 });
    if (o.img) {
      const s = Math.min(150 / o.img.w, 50 / o.img.h);
      d.img(o.img, d.m, d.y + 16, o.img.w * s, o.img.h * s);
    }
    return d.y + 92 + tulis(d, T.name, d.m, d.y + 76, { b: 700, c: d.ink });
  }
  const w = T.w, x = o.x ?? d.W - d.m - w, h = o.gap || 58;
  let y = o.y ?? d.y;
  if (o.pre) y += 14 + tulis(d, T.pre, x + w / 2, y + 10, { a: 'c' });
  if (o.pre2) y += 14 + tulis(d, T.pre2, x + w / 2, y + 10, { a: 'c' });
  if (o.img) {
    const s = Math.min((w * 0.8) / o.img.w, (h - 6) / o.img.h);
    d.img(o.img, x + (w - o.img.w * s) / 2, y + (h - o.img.h * s) / 2 + 2, o.img.w * s, o.img.h * s);
  }
  y += h;
  if (!o.name) d.ln(x + w * 0.14, y + 4, x + w * 0.86, y + 4, d.mute, 0.7, '2 2');
  else y += tulis(d, T.name, x + w / 2, y + 4, { b: 700, c: d.ink, a: 'c' });
  if (o.role) y += tulis(d, T.role, x + w / 2, y + 17, { a: 'c', c: d.mute });
  return y + 22;
}

export const toBlock = (x: DocData, label: string): ToBlock => ({
  label,
  name: x.custCo || x.cust,
  lines: lines(x.custCo && x.cust ? 'u.p. ' + x.cust : '', x.custAddr, [x.custPhone, x.custEmail].filter(Boolean).join('  •  ')),
});

/** Kop surat. */
export function kop(d: Doc, st: StyleKey): void {
  const x = d.data, m = d.m, W = d.W, iw = d.iw, lh = d.cfg.logoSize || 44, L = x.logo, info = contact(x), hf = d.hf || d.font;
  if (st === 'formal' || st === 'classic') {
    let y = m - 10;
    const lw = L ? d.logo(L, m, y, lh, { mw: 90 }) : 0, p = lw ? lw + 14 : 0;
    let e = d.par(x.biz, m + p, y, iw - 2 * p, { z: 17, b: 700, c: d.ink, a: 'c', lh: 22, f: hf });
    for (const s of info) e = d.par(s, m + p, e, iw - 2 * p, { z: 9, lh: 13, a: 'c' });
    y = Math.max(e, y + (L ? lh : 0)) + 9;
    d.ln(m, y, W - m, y, d.ink, 2);
    d.ln(m, y + 3.4, W - m, y + 3.4, d.ink, 0.7);
    d.y = y + 24;
  } else if (st === 'corporate') {
    const lw = L ? (L.src ? Math.min((L.w * lh) / L.h, 110) : lh) + 16 : 0;
    /* nama organisasi yang panjang dibungkus dan kopnya meninggi */
    const nl = d.wrap(x.biz, iw - lw, 16, 700), il = info.flatMap((s) => d.wrap(s, iw * 0.62, 9)), h = Math.max(L ? lh : 0, 20 + (nl.length - 1) * 21 + il.length * 13) + 40;
    d.rect(0, 0, W, h, { fill: d.accent });
    if (L) d.logo(L, m, 20, lh, { inv: !L.src, plate: !!L.src, mw: 110 });
    let y = d.par(x.biz, m + lw, 20, iw - lw, { z: 16, b: 700, c: d.on, lh: 21 });
    for (const s of info) y = d.par(s, m + lw, y, iw * 0.62, { z: 9, lh: 13, c: mix(d.on, d.accent, 0.14) });
    d.y = h + 28;
  } else {
    if (st === 'modern') {
      const strip = () => d.rect(0, 0, 9, d.H, { fill: d.accent });
      strip();
      d.onPage = strip;
    }
    let lw = 0, y = m - 4;
    if (L) lw = d.logo(L, m, y, lh, { mw: 120 }) + 12;
    const a = d.par(x.biz, m + lw, y + (L ? Math.max(0, (lh - 18) / 2) : 0), iw * 0.5 - lw, { z: 14.5, b: 700, c: st === 'modern' ? d.at : d.ink, lh: 18, f: hf });
    let e = y;
    for (const s of info) e = d.par(s, W - m - iw * 0.42, e, iw * 0.42, { z: 9, lh: 13, a: 'r', c: d.mute });
    y = Math.max(a, e, y + (L ? lh : 0)) + 14;
    d.ln(m, y, W - m, y, st === 'modern' ? d.accent : d.line, st === 'modern' ? 1.6 : 0.8);
    d.y = y + 24;
  }
}

export const paras = (d: Doc, s: unknown, o: { gap?: number; z?: number; lh?: number } = {}): void => {
  for (const p of String(s || '').split(/\n{2,}/)) {
    if (!p.trim()) continue;
    d.flow(p, { z: 10, lh: 16, ...o });
    d.y += o.gap ?? 9;
  }
};

export const kv = (d: Doc, rows: [string, unknown][], w = 88): void => {
  for (const [l, v] of rows) {
    if (!v) continue;
    const L = d.wrap(v, d.iw - w - 12, 10);
    d.need(L.length * 15);
    d.text(l, d.m, d.y + 10, { z: 10 });
    d.text(':', d.m + w, d.y + 10, { z: 10 });
    L.forEach((s, i) => d.text(s, d.m + w + 10, d.y + 10 + i * 15, { z: 10 }));
    d.y += L.length * 15 + 1.5;
  }
};

export const placeDate = (x: DocData): string => [x.place, date(x.date)].filter(Boolean).join(', ');

/** Tempat dan tanggal surat di kanan, sebaris dengan baris pertama Nomor/Perihal yang lebarnya kiri. Bila tidak muat
    berdampingan, tempat-tanggal memakai barisnya sendiri dan isi berikutnya turun (hasil: true). */
export const tanggalSurat = (d: Doc, kiri: number): boolean => {
  const B = pas(d, placeDate(d.data), d.iw, { z: 10, tetap: true });
  tulis(d, B, d.W - d.m, d.y + 10, { a: 'r' });
  const turun = !!B.extra || (!!kiri && kiri + JARAK + d.width(B.L[0], B.z) > d.iw);
  if (turun) d.y += 21 + B.extra;
  return turun;
};
