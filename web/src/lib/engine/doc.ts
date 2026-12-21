/* Kanvas dokumen. Tata letak menghasilkan daftar operasi gambar (teks, kotak, garis, poligon,
   lingkaran, gambar) dalam satuan pt. Daftar yang sama dirender menjadi SVG dan PDF. */
import { mix, on as onColor, readable } from './color';
import { widths } from './fonts';

export type Align = 'l' | 'r' | 'c' | undefined;

export interface TextOp { t: 't'; s: string; x: number; y: number; z: number; b: number; f: string; c: string; ls: number }
export interface RectOp { t: 'r'; x: number; y: number; w: number; h: number; fill?: string | null; st?: string | null; sw: number; r: number }
export interface LineOp { t: 'l'; x1: number; y1: number; x2: number; y2: number; c: string; sw: number; dash?: string }
export interface PolyOp { t: 'p'; p: number[]; fill: string }
export interface CircOp { t: 'c'; x: number; y: number; r: number; fill?: string | null; st?: string | null; sw: number }
export interface ImgOp { t: 'i'; src: string; x: number; y: number; w: number; h: number }
export type Op = TextOp | RectOp | LineOp | PolyOp | CircOp | ImgOp;

/** Gambar unggahan (data URL) atau tanda contoh bawaan. */
export interface ImageValue { src?: string; w: number; h: number; sample?: number }
export type LogoValue = ImageValue | { sample: number; src?: undefined; w?: undefined; h?: undefined };

export interface TextOpts {
  f?: string; b?: number; z?: number; ls?: number; a?: Align; c?: string;
  lh?: number; max?: number; x?: number; w?: number;
}

export interface DocConfig {
  show: Record<string, boolean>;
  paper: string;
  logoSize?: number;
  [k: string]: unknown;
}

/* Data dokumen sengaja longgar: tiap jenis dokumen punya kolom berbeda, ditentukan oleh skemanya. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DocData = Record<string, any>;

export interface DocInit {
  W?: number; H?: number; m?: number; mb?: number; font?: string; hf?: string | null; accent?: string;
  data?: DocData; cfg?: DocConfig;
}

export interface TableCol { l: string; w: number; a?: Align }
export type CellPart = string | { s: string; b?: number; c?: string; z?: number } | '' | null | undefined;
export type Cell = CellPart | CellPart[];

export const SIZES: Record<string, [number, number]> = {
  A4: [595.28, 841.89], F4: [609.45, 935.43], Letter: [612, 792], A5: [419.53, 595.28], A5L: [595.28, 419.53], A4L: [841.89, 595.28],
};

export class Doc {
  W = 595.28;
  H = 841.89;
  m = 46;
  mb = 52;
  font = 'jakarta';
  hf: string | null = null;
  accent = '#4F46E5';
  ink = '#0F172A';
  body = '#334155';
  mute = '#64748B';
  line = '#DCE3EC';
  data: DocData = {};
  cfg: DocConfig = { show: {}, paper: 'A4' };
  pages: Op[][] = [[]];
  y: number;
  oy = 0;
  at: string;
  on: string;
  tint: string;
  tint2: string;
  onPage: ((d: Doc) => void) | null = null;
  fixed = false;
  foot = '';
  noNum = false;
  numC: string | null = null;

  constructor(o: DocInit = {}) {
    Object.assign(this, o);
    this.y = this.m;
    this.at = readable(this.accent);
    this.on = onColor(this.accent);
    this.tint = mix(this.accent, '#FFFFFF', 0.92);
    this.tint2 = mix(this.accent, '#FFFFFF', 0.8);
  }

  get iw(): number {
    return this.W - 2 * this.m;
  }

  push(o: Op): this {
    this.pages[this.pages.length - 1].push(o);
    return this;
  }

  /** Buang karakter yang tidak ada di font (diganti bentuk dasarnya bila bisa). */
  clean(s: unknown, f: string = this.font, w = 400): string {
    const T = widths(f, w);
    let o = '';
    for (const c of String(s ?? '')) {
      if (T[c] != null) o += c;
      else if (c === '\n') o += c;
      else if (/\s/.test(c)) o += ' ';
      else for (const k of c.normalize('NFKD')) if (T[k] != null) o += k;
    }
    return o;
  }

  width(s: string, z: number, w = 400, f: string = this.font, ls = 0): number {
    const T = widths(f, w);
    let n = 0;
    let k = 0;
    for (const c of s) {
      n += T[c] || 0;
      k++;
    }
    return n * z + ls * k;
  }

  wrap(s: unknown, w: number, z: number, b = 400, f: string = this.font): string[] {
    const out: string[] = [];
    for (const par of this.clean(s, f, b).split('\n')) {
      let l = '';
      for (let word of par.split(' ')) {
        const t = l ? l + ' ' + word : word;
        if (this.width(t, z, b, f) <= w) {
          l = t;
          continue;
        }
        if (l) out.push(l);
        while (this.width(word, z, b, f) > w && word.length > 1) {
          let i = 1;
          while (i < word.length && this.width(word.slice(0, i + 1), z, b, f) <= w) i++;
          out.push(word.slice(0, i));
          word = word.slice(i);
        }
        l = word;
      }
      out.push(l);
    }
    return out.map((l) => l.replace(/\s+•\s*$/, ''));
  }

  text(raw: unknown, x: number, y: number, o: TextOpts = {}): this {
    const f = o.f || this.font;
    const b = o.b || 400;
    const z = o.z || 9.5;
    const ls = o.ls || 0;
    const s = this.clean(raw, f, b);
    if (!s.trim()) return this;
    if (o.a) {
      const w = this.width(s, z, b, f, ls) - ls;
      x -= o.a === 'r' ? w : w / 2;
    }
    return this.push({ t: 't', s, x, y: y + this.oy, z, b, f, c: o.c || this.body, ls });
  }

  /** Teks satu baris yang mengecil bila terlalu panjang. */
  fit(s: unknown, x: number, y: number, w: number, o: TextOpts & { z: number }): number {
    let z = o.z;
    const f = o.f || this.font;
    while (z > 7 && this.width(this.clean(s, f, o.b || 400), z, o.b || 400, f, o.ls || 0) > w) z -= 0.5;
    this.text(s, x, y, { ...o, z });
    return z;
  }

  rect(x: number, y: number, w: number, h: number, o: { fill?: string | null; st?: string | null; sw?: number; r?: number } = {}): this {
    return this.push({ t: 'r', x, y: y + this.oy, w, h, fill: o.fill, st: o.st, sw: o.sw || 0.7, r: o.r || 0 });
  }

  ln(x1: number, y1: number, x2: number, y2: number, c: string = this.line, sw = 0.7, dash?: string): this {
    return this.push({ t: 'l', x1, y1: y1 + this.oy, x2, y2: y2 + this.oy, c, sw, dash });
  }

  tri(p: number[], fill: string): this {
    return this.push({ t: 'p', p: p.map((v, i) => (i % 2 ? v + this.oy : v)), fill });
  }

  circ(x: number, y: number, r: number, fill?: string | null, st?: string | null, sw = 1): this {
    return this.push({ t: 'c', x, y: y + this.oy, r, fill, st, sw });
  }

  img(i: { src?: string }, x: number, y: number, w: number, h: number): this {
    return this.push({ t: 'i', src: i.src as string, x, y: y + this.oy, w, h });
  }

  /** Paragraf tetap (tanpa pindah halaman); mengembalikan y berikutnya. */
  par(s: unknown, x: number, y: number, w: number, o: TextOpts = {}): number {
    const z = o.z || 9.5;
    const lh = o.lh || z * 1.5;
    let L = this.wrap(s, w, z, o.b || 400, o.f || this.font);
    if (o.max && L.length > o.max) L = L.slice(0, o.max);
    L.forEach((l) => {
      this.text(l, o.a === 'r' ? x + w : o.a === 'c' ? x + w / 2 : x, y + z * 0.95, o);
      y += lh;
    });
    return y;
  }

  /** Paragraf mengalir, pindah halaman bila perlu. */
  flow(s: unknown, o: TextOpts = {}): this {
    const z = o.z || 10;
    const lh = o.lh || z * 1.6;
    const x = o.x ?? this.m;
    const w = o.w ?? this.iw;
    if (!String(s || '').trim()) return this;
    const L = this.wrap(s, w, z, o.b || 400, o.f || this.font);
    L.forEach((l, i) => {
      if (i === 0 && L.length > 1) this.need(lh * 2);
      this.need(lh);
      this.text(l, o.a === 'c' ? x + w / 2 : x, this.y + z * 0.95, o);
      this.y += l.trim() ? lh : lh * 0.6;
    });
    return this;
  }

  need(h: number): boolean | undefined {
    if (this.y + h > this.H - this.mb && !this.fixed) {
      this.page();
      return true;
    }
    return undefined;
  }

  page(): void {
    this.pages.push([]);
    this.y = this.m;
    if (this.onPage) this.onPage(this);
  }

  /** Logo: gambar unggahan, atau tanda contoh bawaan. Mengembalikan lebar yang dipakai. */
  logo(l: LogoValue | null | undefined, x: number, y: number, h: number, o: { a?: Align; mw?: number; inv?: boolean; plate?: boolean } = {}): number {
    if (!l) return 0;
    const src = l.src;
    const lw = l.w as number;
    const lhh = l.h as number;
    const scale = src ? Math.min(h / lhh, (o.mw || h * 3.2) / lw) : 1;
    const w = src ? lw * scale : h;
    const hh = src ? lhh * scale : h;
    x = o.a === 'r' ? x - w : o.a === 'c' ? x - w / 2 : x;
    if (src) {
      if (o.plate) this.rect(x - 6, y - 6, w + 12, hh + 12, { fill: '#FFFFFF', r: 6 });
      this.img(l, x, y + ((h - hh) / 2) * (o.plate ? 0 : 1), w, hh);
    } else {
      const c = o.inv ? this.on : this.accent;
      const k = o.inv ? this.accent : '#FFFFFF';
      const R = (a: number, b: number, p: number, q: number, f = k, r = 0) => this.rect(x + h * a, y + h * b, h * p, h * q, { fill: f, r: h * r });
      const T = (...p: number[]) => this.tri(p.map((v, i) => (i % 2 ? y : x) + h * v), k);
      const O = (a: number, b: number, r: number, f = k) => this.circ(x + h * a, y + h * b, h * r, f);
      if (l.sample === 2) { R(0, 0, 1, 1, c, 0.1); R(0.2, 0.52, 0.27, 0.27); R(0.53, 0.52, 0.27, 0.27); R(0.365, 0.19, 0.27, 0.27); }
      else if (l.sample === 3) { O(0.5, 0.5, 0.5, c); O(0.5, 0.52, 0.3); O(0.5, 0.4, 0.3, c); O(0.5, 0.3, 0.09); }
      else if (l.sample === 4) { R(0, 0, 1, 1, c, 0.22); T(0.2, 0.3, 0.47, 0.4, 0.2, 0.72); T(0.47, 0.4, 0.47, 0.82, 0.2, 0.72); T(0.8, 0.3, 0.53, 0.4, 0.8, 0.72); T(0.53, 0.4, 0.53, 0.82, 0.8, 0.72); O(0.5, 0.24, 0.08); }
      else if (l.sample === 5) {
        O(0.5, 0.5, 0.5, c); O(0.5, 0.62, 0.17);
        for (const a of [-72, -36, 0, 36, 72]) {
          const q = (a * Math.PI) / 180, s = Math.sin(q), m = Math.cos(q);
          T(0.5 + s * 0.24 - m * 0.05, 0.62 - m * 0.24 - s * 0.05, 0.5 + s * 0.24 + m * 0.05, 0.62 - m * 0.24 + s * 0.05, 0.5 + s * 0.42, 0.62 - m * 0.42);
        }
      } else { R(0, 0, 1, 1, c, 0.22); T(0.24, 0.76, 0.24, 0.24, 0.5, 0.5); T(0.76, 0.24, 0.76, 0.76, 0.5, 0.5); O(0.5, 0.26, 0.075); }
    }
    return w;
  }

  /** Tabel yang bisa terpotong antarhalaman, dengan kepala tabel diulang. */
  table({ x = this.m, w = this.iw, cols, rows, kind = 'line', z = 9.5, py = 8 }: { x?: number; w?: number; cols: TableCol[]; rows: Cell[][]; kind?: string; z?: number; py?: number }): this {
    const lh = z * 1.45;
    const sum = cols.reduce((a, c) => a + c.w, 0);
    const cw = cols.map((c) => (c.w / sum) * w);
    const xs: number[] = [];
    cw.reduce((a, c, i) => ((xs[i] = a), a + c), x);
    const last = cols.length - 1;
    const open = kind === 'line';
    const pl = (i: number) => (open && i === 0 ? 0 : 7);
    const pr = (i: number) => (open && i === last ? 0 : 7);
    const hl = cols.map((c, i) => this.wrap(c.l, cw[i] - pl(i) - pr(i), z - 0.4, 700));
    const hh = Math.max(...hl.map((l) => l.length)) * lh + py * 1.7;
    const put = (l: string, i: number, y: number, o: TextOpts) =>
      this.text(l, cols[i].a === 'r' ? xs[i] + cw[i] - pr(i) : cols[i].a === 'c' ? xs[i] + cw[i] / 2 : xs[i] + pl(i), y, { ...o, a: cols[i].a });
    const head = () => {
      const y = this.y;
      let c = this.ink;
      if (kind === 'fill') { this.rect(x, y, w, hh, { fill: this.accent }); c = this.on; }
      if (kind === 'soft') { this.rect(x, y, w, hh, { fill: this.tint2, r: 5 }); c = readable(mix(this.accent, '#0F172A', 0.35)); }
      if (kind === 'grid') cols.forEach((_, i) => this.rect(xs[i], y, cw[i], hh, { fill: this.tint, st: mix(this.ink, '#FFFFFF', 0.45) }));
      if (open) { this.ln(x, y, x + w, y, this.ink, 1.1); this.ln(x, y + hh, x + w, y + hh, this.line, 0.8); }
      hl.forEach((L, i) => L.forEach((l, j) => put(l, i, y + py * 0.85 + lh * j + z * 0.98, { z: z - 0.4, b: 700, c })));
      this.y += hh;
    };
    type Line = { s: string; z: number; b?: number; c: string };
    const R: Line[][][] = rows.map((r) =>
      r.map((cell, i) =>
        (Array.isArray(cell) ? cell : [cell])
          .filter((c) => c !== '' && c != null)
          .flatMap((c, k) => {
            const o = typeof c === 'object' && c ? c : { s: c as string };
            const oo = o as { s: string; b?: number; c?: string; z?: number };
            return this.wrap(oo.s, cw[i] - pl(i) - pr(i), oo.z || z, oo.b || 400).map((s) => ({ s, z: oo.z || z, b: oo.b, c: oo.c || (k ? this.mute : this.body) }));
          }),
      ),
    );
    const height = (n: number) => n * lh + py * 2;
    if (R.length && this.y + hh + Math.min(height(Math.max(1, ...R[0].map((l) => l.length))), 150) > this.H - this.mb) this.page();
    head();
    R.forEach((cells, ri) => {
      let from = 0;
      const total = Math.max(1, ...cells.map((l) => l.length));
      while (from < total) {
        let room = this.H - this.mb - this.y;
        const left = total - from;
        let n = left;
        if (height(left) > room) {
          const fits = Math.floor((room - py * 2) / lh);
          if (fits < 3 || height(left) < 220) { this.page(); head(); room = this.H - this.mb - this.y; }
          n = Math.max(1, Math.min(left, Math.floor((room - py * 2) / lh)));
        }
        const h = height(n);
        const y = this.y;
        if (kind === 'grid') cols.forEach((_, i) => this.rect(xs[i], y, cw[i], h, { st: mix(this.ink, '#FFFFFF', 0.45) }));
        else if (kind === 'soft' && ri % 2) this.rect(x, y, w, h, { fill: '#F6F8FB', r: 3 });
        cells.forEach((L, i) => L.slice(from, from + n).forEach((l, j) => put(l.s, i, y + py + lh * j + z * 0.95, l)));
        if (kind === 'line' || kind === 'fill') this.ln(x, y + h, x + w, y + h, this.line, 0.7);
        this.y += h;
        from += n;
        if (from < total) { this.page(); head(); }
      }
    });
    return this;
  }

  /** Nomor halaman dan kaki dokumen. */
  finish(): this {
    const n = this.pages.length;
    if ((n > 1 || this.foot) && !this.noNum)
      this.pages.forEach((p, i) => {
        const s = `Halaman ${i + 1} dari ${n}`;
        if (this.foot) {
          p.push({ t: 'l', x1: this.m, y1: this.H - 38, x2: this.W - this.m, y2: this.H - 38, c: this.line, sw: 0.7 });
          let f = this.clean(this.foot);
          while (f.length > 4 && this.width(f, 8) > this.iw - 90) f = f.slice(0, -2);
          p.push({ t: 't', s: f, x: this.m, y: this.H - 24, z: 8, b: 400, f: this.font, c: this.mute, ls: 0 });
        }
        p.push({ t: 't', s, x: this.W - this.m - this.width(s, 8), y: this.H - 24, z: 8, b: 400, f: this.font, c: this.numC || this.mute, ls: 0 });
      });
    return this;
  }
}
