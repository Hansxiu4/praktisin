/* Potongan tata letak yang dipakai bersama: kepala dokumen, tabel item, total, tanda tangan, kop surat. */
import { calc, type CalcResult } from '@/lib/engine/calc';
import { mix, readable } from '@/lib/engine/color';
import type { Cell, Doc, DocData, ImageValue, TableCol } from '@/lib/engine/doc';
import { date, money, qty } from '@/lib/engine/format';
import { lines } from './shared';
import type { StyleKey } from './types';

export { date, money, qty, mix, readable, calc, lines };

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

/** Kepala dokumen bisnis dalam lima gaya. */
export function head(d: Doc, st: StyleKey, o: HeadOpts): void {
  const x = d.data, m = d.m, W = d.W, iw = d.iw, k = W < 500 ? 0.74 : 1, lh = (d.cfg.logoSize || 44) * k, L = x.logo, name = x.biz, info = o.info || contact(x), hf = d.hf || d.font;
  const to = o.to || null, metas = o.metas || [];
  if (st === 'corporate') {
    const nw = iw * 0.56;
    const lw = L ? (L.src ? Math.min(L.w * Math.min(lh / L.h, 1e9), lh * 3.2) : lh) + 16 : 0;
    const nl = d.wrap(name, nw - lw, 15 * k, 700);
    const il = info.flatMap((s) => d.wrap(s, nw - lw, 9));
    const hh = Math.max(L ? lh : 0, nl.length * 19 * k + il.length * 13, 44) + 48 * k;
    d.rect(0, 0, W, hh, { fill: d.accent });
    let y = 24 * k;
    if (L) d.logo(L, m, y, lh, { inv: !L.src, plate: !!L.src });
    y = d.par(name, m + lw, y, nw - lw, { z: 15 * k, b: 700, c: d.on, lh: 19 * k }) + 2;
    for (const s of info) y = d.par(s, m + lw, y, nw - lw, { z: 9, lh: 13, c: mix(d.on, d.accent, 0.14) });
    d.fit(o.title, W - m, 24 * k + 22 * k, iw * 0.4, { z: 27 * k, b: 700, c: d.on, a: 'r', f: hf });
    if (o.no) d.fit(o.no, W - m, 24 * k + 40 * k, iw * 0.4, { z: 10.5 * k, c: mix(d.on, d.accent, 0.14), a: 'r' });
    d.y = hh + 26 * k;
  } else if (st === 'modern') {
    const strip = () => d.rect(0, 0, 9, d.H, { fill: d.accent });
    strip();
    d.onPage = strip;
    const half = iw * 0.47;
    let a = m;
    d.fit(o.title, m, a + 27 * k, half, { z: 32 * k, b: 700, c: d.at, f: hf });
    if (o.no) d.fit(o.no, m, a + 45 * k, half, { z: 11 * k, c: d.mute });
    a += 54 * k;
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
    if (o.no) d.text('Nomor: ' + o.no, W / 2, y + 16, { z: 9.5, a: 'c' });
    d.y = y + (o.no ? 34 : 20);
  } else if (st === 'elegant') {
    let y = m - 4;
    if (L) { d.logo(L, W / 2, y, lh * 0.9, { a: 'c' }); y += lh * 0.9 + 12; }
    y = d.par(name, m, y, iw, { z: 12, b: 700, c: d.ink, lh: 16, a: 'c' });
    for (const s of info) y = d.par(s, m, y, iw, { z: 9, lh: 13, a: 'c', c: d.mute });
    y += 16 * k;
    d.ln(m, y, W - m, y, mix(d.accent, '#FFFFFF', 0.45), 0.7);
    y += 36 * k;
    d.text(o.title, W / 2, y, { z: 29 * k, c: d.at, a: 'c', f: 'playfair' });
    if (o.no) d.text(o.no, W / 2, y + 18, { z: 9.5, a: 'c', c: d.mute });
    y += o.no ? 34 : 20;
    d.ln(m, y, W - m, y, mix(d.accent, '#FFFFFF', 0.45), 0.7);
    d.y = y + 20 * k;
  } else {
    /* minimal */
    let y = m, lw = 0;
    const half = iw * 0.56;
    if (L) lw = d.logo(L, m, y, lh) + 12;
    y = d.par(name, m + lw, y, half - lw, { z: 13 * k + 1, b: 700, c: d.ink, lh: 18 * k + 1 });
    for (const s of info) y = d.par(s, m + lw, y, half - lw, { z: 9, lh: 13, c: d.mute });
    d.fit(o.title, W - m, m + 22 * k, iw * 0.4, { z: 27 * k, b: 700, c: d.ink, a: 'r', f: hf });
    if (o.no) d.fit(o.no, W - m, m + 39 * k, iw * 0.4, { z: 10.5 * k, c: d.at, b: 700, a: 'r' });
    d.y = Math.max(y, m + (L ? lh : 44 * k)) + 22 * k;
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
  d.table({ cols, rows: rows.length ? rows : [mini ? ['Belum ada item', '', '', ''] : ['', 'Belum ada item', '', '', '']], kind: kindOf(st), z: mini ? 8.6 : 9.5 });
  d.y += 14;
  return { c, cur };
}

export function totals(d: Doc, st: StyleKey, rows: [string, string][], big: [string, string], o: { w?: number } = {}): number {
  const w = o.w || Math.min(238, d.iw * 0.62), x = d.W - d.m - w, box = st === 'corporate' || st === 'modern', h = rows.length * 18 + 40;
  d.need(h);
  let y = d.y;
  for (const [l, v] of rows) {
    d.text(l, x + (box ? 12 : 0), y + 11, { z: 9.3, c: d.mute });
    d.text(v, x + w - (box ? 12 : 0), y + 11, { z: 9.3, a: 'r', c: d.ink });
    y += 18;
  }
  y += 3;
  if (box) {
    const f = st === 'corporate';
    d.rect(x, y, w, 33, { fill: f ? d.accent : d.tint2, r: 7 });
    const c = f ? d.on : readable(mix(d.accent, '#0F172A', 0.35));
    d.text(big[0], x + 12, y + 21, { z: 10, b: 700, c });
    d.fit(big[1], x + w - 12, y + 21.5, w * 0.6, { z: 14, b: 700, a: 'r', c });
    y += 33;
  } else {
    d.ln(x, y, x + w, y, d.ink, 1.2);
    d.text(big[0], x, y + 20, { z: 10, b: 700, c: d.ink });
    d.fit(big[1], x + w, y + 21, w * 0.66, { z: 15, b: 700, a: 'r', c: d.at });
    y += 30;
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

interface SignOpts { left?: boolean; pre?: string; pre2?: string; name?: string; role?: string; img?: ImageValue | null; w?: number; x?: number; y?: number; gap?: number }
export function sign(d: Doc, o: SignOpts): number {
  if (o.left) {
    d.text(o.pre, d.m, d.y + 10, { z: 9.5 });
    if (o.img) {
      const s = Math.min(150 / o.img.w, 50 / o.img.h);
      d.img(o.img, d.m, d.y + 16, o.img.w * s, o.img.h * s);
    }
    d.text(o.name, d.m, d.y + 76, { z: 10, b: 700, c: d.ink });
    return d.y + 92;
  }
  const w = o.w || 190, x = o.x ?? d.W - d.m - w, h = o.gap || 58;
  let y = o.y ?? d.y;
  if (o.pre) { d.text(o.pre, x + w / 2, y + 10, { z: 9.5, a: 'c' }); y += 14; }
  if (o.pre2) { d.text(o.pre2, x + w / 2, y + 10, { z: 9.5, a: 'c' }); y += 14; }
  if (o.img) {
    const s = Math.min((w * 0.8) / o.img.w, (h - 6) / o.img.h);
    d.img(o.img, x + (w - o.img.w * s) / 2, y + (h - o.img.h * s) / 2 + 2, o.img.w * s, o.img.h * s);
  }
  y += h;
  if (!o.name) d.ln(x + w * 0.14, y + 4, x + w * 0.86, y + 4, d.mute, 0.7, '2 2');
  else d.fit(o.name, x + w / 2, y + 4, w, { z: 10, b: 700, c: d.ink, a: 'c' });
  if (o.role) d.fit(o.role, x + w / 2, y + 17, w, { z: 9, a: 'c', c: d.mute });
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
    const il = info.flatMap((s) => d.wrap(s, iw * 0.62, 9)), h = Math.max(L ? lh : 0, 20 + il.length * 13) + 40;
    d.rect(0, 0, W, h, { fill: d.accent });
    let lw = 0;
    if (L) {
      d.logo(L, m, 20, lh, { inv: !L.src, plate: !!L.src, mw: 110 });
      lw = (L.src ? Math.min((L.w * lh) / L.h, 110) : lh) + 16;
    }
    let y = d.par(x.biz, m + lw, 20, iw - lw, { z: 16, b: 700, c: d.on, lh: 21, max: 1 });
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
