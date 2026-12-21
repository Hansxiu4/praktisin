/* Keadaan dokumen dan penyusunan tata letak. TypeScript murni, tanpa React. */
import { Doc, SIZES, type DocConfig, type DocData } from '@/lib/engine/doc';
import { today } from '@/lib/engine/format';
import { renderSvg } from '@/lib/engine/svg';
import { getDoc } from './registry';
import type { DocDef, DocState } from './types';

export const clone = <T>(o: T): T => JSON.parse(JSON.stringify(o));

const must = (id: string): DocDef => {
  const D = getDoc(id);
  if (!D) throw new Error('Dokumen tidak dikenal: ' + id);
  return D;
};

/** Item kosong untuk daftar dinamis (jumlah bawaan 1). */
export const blank = (id: string, k: string): DocData => {
  const F = must(id).form.flatMap((s) => s.f).find((f) => f.k === k);
  const o: DocData = {};
  F?.sub?.forEach((f) => (o[f.k] = f.t === 'qty' ? 1 : ''));
  return o;
};

/** Keadaan baru: berisi data contoh, atau kosong bila empty. */
export const fresh = (id: string, empty = false): DocState => {
  const D = must(id);
  const show: Record<string, boolean> = {};
  for (const k in D.show) show[k] = !!D.show[k][1];
  const s: DocState = { v: 1, tpl: D.tpls[0].id, accent: null, font: null, logoSize: 44, paper: D.paper[0][0], show, data: clone(D.sample), sample: !empty };
  if (empty) {
    const x = s.data;
    for (const k in x) {
      const v = x[k];
      if (k === 'date') x[k] = today();
      else if (k === 'due') x[k] = today(14);
      else if (k === 'no') x[k] = D.no || '';
      else if (['cur', 'discType', 'taxName', 'feeName', 'title'].includes(k)) continue;
      else if (k === 'taxOn') x[k] = false;
      else if (Array.isArray(v)) x[k] = [blank(id, k)];
      else if (v && typeof v === 'object') x[k] = null;
      else if (typeof v === 'number') x[k] = '';
      else x[k] = typeof v === 'string' ? '' : v;
    }
  }
  return s;
};

/** Susun dokumen menjadi daftar operasi gambar per halaman. */
export const layout = (id: string, s: Pick<DocState, 'tpl' | 'accent' | 'font' | 'paper' | 'data' | 'show' | 'logoSize'>): Doc => {
  const D = must(id);
  const t = D.tpls.find((q) => q.id === s.tpl) || D.tpls[0];
  const p = s.paper;
  let [W, H] = SIZES[p === '80' ? 'A4' : p] || SIZES.A4;
  let m = 46;
  if (p === '80') { W = 226.77; H = 4000; m = 12; }
  if (p === 'A5') m = 32;
  if (D.margin) m = D.margin;
  const font = s.font || t.font;
  const d = new Doc({ W, H, m, accent: s.accent || t.accent, font, hf: s.font ? null : t.hf, data: s.data, cfg: s as unknown as DocConfig });
  D.layout(d, t.st);
  return d.finish();
};

const cache = new Map<string, { svg: string; W: number; H: number }>();
/** Gambar mini template dengan data contoh (di-cache). */
export const thumb = (id: string, tid: string, accent?: string | null) => {
  const k = id + tid + (accent || '');
  let c = cache.get(k);
  if (!c) {
    const s = fresh(id);
    s.tpl = tid;
    s.accent = accent || null;
    const d = layout(id, s);
    c = { svg: renderSvg(d), W: d.W, H: d.H };
    cache.set(k, c);
  }
  return c;
};

/** Nama berkas PDF yang aman. */
export const fileName = (id: string, data: DocData): string =>
  (must(id).file(data).normalize('NFKD').replace(/[^\w .()-]+/g, '-').replace(/\s+/g, ' ').replace(/^[-\s]+|[-\s]+$/g, '').slice(0, 90) || 'Dokumen') + '.pdf';
