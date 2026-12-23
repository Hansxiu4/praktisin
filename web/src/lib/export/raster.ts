/* Rasterisasi dokumen ke PNG/JPG di browser. Memakai daftar operasi yang sama dengan pratinjau dan PDF:
   tiap halaman dirender menjadi SVG (renderSvg), font dokumen disisipkan sebagai @font-face data URI,
   lalu SVG digambar ke canvas. Banyak halaman dikemas menjadi ZIP (fflate dimuat lazy). */
import type { Doc } from '@/lib/engine/doc';
import { browserFontLoader, type FontLoader } from '@/lib/engine/pdf';
import { renderSvg } from '@/lib/engine/svg';
import { pixelSize, setJpegDpi, setPngDpi } from './bytes';
import { IMAGE, JPG_QUALITY, type Fmt } from './formats';

type Pages = Pick<Doc, 'pages' | 'W' | 'H'>;

/** CSS @font-face untuk semua font yang dipakai dokumen, dengan berkas TTF sebagai data URI. */
export const fontFaceCss = async (d: Pages, loadFont: FontLoader = browserFontLoader): Promise<string> => {
  const used = new Map<string, [string, number]>();
  for (const p of d.pages.flat()) if (p.t === 't') used.set(p.f + '-' + p.b, [p.f, p.b]);
  const rules = await Promise.all([...used.values()].map(async ([f, b]) =>
    `@font-face{font-family:doc-${f};src:url(data:font/ttf;base64,${await loadFont(f, b)}) format("truetype");font-weight:${b};font-style:normal}`));
  return rules.join('');
};

/** Sama dengan `.page text` di globals.css; CSS halaman tidak berlaku di dalam gambar. Tanpa geometricPrecision, Chrome
    di Linux membulatkan jarak huruf ke piksel, sehingga teks gambar bergeser dari PDF. */
const TEXT_CSS = 'text{font-kerning:none;font-variant-ligatures:none;white-space:pre;text-rendering:geometricPrecision}';

/** SVG mandiri satu halaman: ukuran piksel eksplisit, font tersisip, dan aturan teks pratinjau. */
export const standaloneSvg = (d: Pages, i: number, w: number, h: number, css: string): string => {
  const svg = renderSvg(d, i);
  const head = svg.indexOf('>') + 1;
  return svg.slice(0, head).replace('<svg ', `<svg width="${w}" height="${h}" preserveAspectRatio="none" `) + `<style>${css}${TEXT_CSS}</style>` + svg.slice(head);
};

const loadImage = (svg: string): Promise<HTMLImageElement> => new Promise((ok, no) => {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  const img = new Image();
  img.onload = () => {
    URL.revokeObjectURL(url);
    ok(img);
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    no(new Error('Gambar halaman gagal dibuat'));
  };
  img.src = url;
});

const toBlob = (c: HTMLCanvasElement, mime: string, q?: number): Promise<Blob> => new Promise((ok, no) => {
  c.toBlob((b) => (b ? ok(b) : no(new Error('Gambar halaman gagal dibuat'))), mime, q);
});

/** Gambar satu SVG ke canvas berlatar putih dan kodekan sebagai PNG/JPG berisi metadata dpi. */
const rasterize = async (svg: string, w: number, h: number, f: { type: 'png' | 'jpg'; mime: string }, dpi: number): Promise<Uint8Array> => {
  const img = await loadImage(svg);
  await img.decode?.().catch(() => {});
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { alpha: f.type === 'png' });
  if (!g) throw new Error('Gambar halaman gagal dibuat');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, h);
  g.drawImage(img, 0, 0, w, h);
  const blob = await toBlob(c, f.mime, f.type === 'jpg' ? JPG_QUALITY : undefined);
  c.width = c.height = 0; // lepaskan memori canvas segera (penting di Safari)
  const b = new Uint8Array(await blob.arrayBuffer());
  return f.type === 'png' ? setPngDpi(b, dpi) : setJpegDpi(b, dpi);
};

export interface ImageResult {
  /** berkas yang diunduh: satu gambar, atau ZIP bila lebih dari satu halaman */
  blob: Blob;
  name: string;
  /** satu File per halaman (untuk dibagikan) */
  files: File[];
  dpi: number;
  reduced: boolean;
  zip: boolean;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Buat gambar semua halaman. base = nama dokumen tanpa ekstensi. */
export const renderImages = async (d: Pages, fmt: Exclude<Fmt, 'pdf'>, base: string, loadFont?: FontLoader): Promise<ImageResult> => {
  const f = IMAGE[fmt];
  const size = pixelSize(d.W, d.H, f.dpi);
  const css = await fontFaceCss(d, loadFont);
  const n = d.pages.length;
  const files: File[] = [];
  for (let i = 0; i < n; i++) {
    const bytes = await rasterize(standaloneSvg(d, i, size.w, size.h, css), size.w, size.h, f, size.dpi);
    const name = n > 1 ? `${base} - Halaman ${pad(i + 1)}.${f.ext}` : `${base}.${f.ext}`;
    files.push(new File([bytes as Uint8Array<ArrayBuffer>], name, { type: f.mime }));
  }
  if (n === 1) return { blob: files[0], name: files[0].name, files, dpi: size.dpi, reduced: size.reduced, zip: false };
  const { zipSync } = await import('fflate').catch(() => {
    throw new Error('Pustaka ZIP gagal dimuat');
  });
  const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
  for (const x of files) entries[x.name] = [new Uint8Array(await x.arrayBuffer()), { level: 0 }];
  const zip = zipSync(entries);
  return { blob: new Blob([zip as Uint8Array<ArrayBuffer>], { type: 'application/zip' }), name: `${base} (${f.label}).zip`, files, dpi: size.dpi, reduced: size.reduced, zip: true };
};
