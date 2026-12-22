/* Renderer PDF: membaca daftar operasi yang sama dengan pratinjau SVG.
   jsPDF dan berkas font dimuat lazy saat pengguna mengunduh. */
import type { Doc } from './doc';
import { fontUrl, pdfFontName } from './fonts';

export type FontLoader = (font: string, weight: number) => Promise<string>;

const toBinary = (buf: ArrayBuffer): string => {
  const b = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return s;
};

const cache = new Map<string, Promise<string>>();
/** Memuat TTF dari /fonts/doc dan mengembalikan base64 untuk VFS jsPDF. */
export const browserFontLoader: FontLoader = (f, w) => {
  const k = `${f}-${w}`;
  let p = cache.get(k);
  if (!p) {
    p = fetch(fontUrl(f, w))
      .then((r) => {
        if (!r.ok) throw new Error('Font dokumen gagal dimuat');
        return r.arrayBuffer();
      })
      .then((b) => btoa(toBinary(b)));
    p.catch(() => cache.delete(k));
    cache.set(k, p);
  }
  return p;
};

let lib: Promise<typeof import('jspdf')> | null = null;
export const loadPdfLib = () => {
  if (!lib) {
    lib = import('jspdf');
    lib.catch(() => {
      lib = null;
    });
  }
  return lib.catch(() => {
    throw new Error('Pustaka PDF gagal dimuat');
  });
};

/** Bangun PDF dari dokumen. Mengembalikan ArrayBuffer agar bisa dipakai di browser maupun Node. */
export const renderPdfBuffer = async (d: Pick<Doc, 'pages' | 'W' | 'H'>, title: string, loadFont: FontLoader = browserFontLoader): Promise<ArrayBuffer> => {
  const { jsPDF } = await loadPdfLib();
  const or = d.W > d.H ? 'l' : 'p';
  const pdf = new jsPDF({ unit: 'pt', format: [d.W, d.H], orientation: or, compress: true });
  pdf.setProperties({ title, creator: 'Praktisin' });
  const used: Record<string, [string, number]> = {};
  for (const p of d.pages.flat()) if (p.t === 't') used[p.f + '-' + p.b] = [p.f, p.b];
  const files = await Promise.all(Object.entries(used).map(async ([k, [f, b]]) => [k, f, b, await loadFont(f, b)] as const));
  for (const [k, f, b, data] of files) {
    pdf.addFileToVFS(k + '.ttf', data);
    pdf.addFont(k + '.ttf', pdfFontName(f), b === 700 ? 'bold' : 'normal');
  }
  d.pages.forEach((ops, i) => {
    if (i) pdf.addPage([d.W, d.H], or);
    for (const p of ops)
      switch (p.t) {
        case 't':
          pdf.setFont(pdfFontName(p.f), p.b === 700 ? 'bold' : 'normal');
          pdf.setFontSize(p.z);
          pdf.setTextColor(p.c);
          pdf.text(p.s, p.x, p.y, { charSpace: p.ls || 0 });
          break;
        case 'r': {
          const m = p.fill && p.st ? 'FD' : p.fill ? 'F' : 'S';
          if (p.fill) pdf.setFillColor(p.fill);
          if (p.st) {
            pdf.setDrawColor(p.st);
            pdf.setLineWidth(p.sw);
          }
          if (p.r) pdf.roundedRect(p.x, p.y, p.w, p.h, p.r, p.r, m);
          else pdf.rect(p.x, p.y, p.w, p.h, m);
          break;
        }
        case 'l':
          pdf.setDrawColor(p.c);
          pdf.setLineWidth(p.sw);
          pdf.setLineDashPattern(p.dash ? p.dash.split(' ').map(Number) : [], 0);
          pdf.line(p.x1, p.y1, p.x2, p.y2);
          pdf.setLineDashPattern([], 0);
          break;
        case 'p':
          pdf.setFillColor(p.fill);
          pdf.triangle(p.p[0], p.p[1], p.p[2], p.p[3], p.p[4], p.p[5], 'F');
          break;
        case 'c':
          if (p.fill) pdf.setFillColor(p.fill);
          if (p.st) {
            pdf.setDrawColor(p.st);
            pdf.setLineWidth(p.sw);
          }
          pdf.circle(p.x, p.y, p.r, p.fill && p.st ? 'FD' : p.fill ? 'F' : 'S');
          break;
        case 'i':
          if (p.src) pdf.addImage(p.src, p.src.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG', p.x, p.y, p.w, p.h);
      }
  });
  return pdf.output('arraybuffer');
};

export const renderPdf = async (d: Pick<Doc, 'pages' | 'W' | 'H'>, title: string, loadFont?: FontLoader): Promise<Blob> =>
  new Blob([await renderPdfBuffer(d, title, loadFont)], { type: 'application/pdf' });
