import type { Doc } from './doc';

/** Escape untuk teks yang masuk ke SVG atau HTML. */
export const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

/** Warna hanya boleh berupa heks; mencegah atribut disusupi lewat warna kustom. */
const col = (c: unknown): string => (typeof c === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(c) ? c : 'none');
/** Gambar hanya boleh data URL gambar raster. */
const safeSrc = (s: string): string => (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s) ? s : '');

const N = (n: number) => +n.toFixed(2);

/** Render satu halaman daftar operasi menjadi string SVG. */
export const renderSvg = (d: Pick<Doc, 'pages' | 'W' | 'H'>, i = 0): string => {
  let o = '';
  for (const p of d.pages[i] || [])
    switch (p.t) {
      case 't':
        o += `<text x="${N(p.x)}" y="${N(p.y)}" font-size="${p.z}" font-family="doc-${esc(p.f)}" fill="${col(p.c)}"${p.b === 700 ? ' font-weight="700"' : ''}${p.ls ? ` letter-spacing="${p.ls}"` : ''}>${esc(p.s)}</text>`;
        break;
      case 'r':
        o += `<rect x="${N(p.x)}" y="${N(p.y)}" width="${N(p.w)}" height="${N(p.h)}"${p.r ? ` rx="${p.r}"` : ''} fill="${p.fill ? col(p.fill) : 'none'}"${p.st ? ` stroke="${col(p.st)}" stroke-width="${p.sw}"` : ''}/>`;
        break;
      case 'l':
        o += `<line x1="${N(p.x1)}" y1="${N(p.y1)}" x2="${N(p.x2)}" y2="${N(p.y2)}" stroke="${col(p.c)}" stroke-width="${p.sw}"${p.dash ? ` stroke-dasharray="${esc(p.dash)}"` : ''}/>`;
        break;
      case 'p':
        o += `<polygon points="${p.p.map(N).join(' ')}" fill="${col(p.fill)}"/>`;
        break;
      case 'c':
        o += `<circle cx="${N(p.x)}" cy="${N(p.y)}" r="${N(p.r)}" fill="${p.fill ? col(p.fill) : 'none'}"${p.st ? ` stroke="${col(p.st)}" stroke-width="${p.sw}"` : ''}/>`;
        break;
      case 'i':
        o += `<image href="${esc(safeSrc(p.src))}" x="${N(p.x)}" y="${N(p.y)}" width="${N(p.w)}" height="${N(p.h)}" preserveAspectRatio="none"/>`;
    }
  return `<svg class="page" viewBox="0 0 ${N(d.W)} ${N(d.H)}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${o}</svg>`;
};
