/* Matriks QR (uqr) dan gambarnya sebagai SVG buatan sendiri. PNG dan PDF dibuat dari SVG yang sama (keluaran.ts).
   Batas keamanan pemindaian dijaga di sini juga, bukan hanya di formulir: melanggarnya menggagalkan pembuatan gambar. */
import { encode } from 'uqr';
import { utuhkan } from '../whatsapp/link';
import { byteUtf8, MAKS_BYTE } from './isi';
import { masalahWarna } from './warna';

/** Tepi kosong di sekeliling QR, dalam modul. */
export const MARGIN = 4;
/** Sisi alas logo terhadap lebar QR (tanpa margin). */
export const SISI_LOGO = 0.2;
export const MAKS_AJAKAN = 60;

export interface Qr { n: number; modul: boolean[][]; koreksi: 'M' | 'H' }

export const buatQr = (isi: string, logo: boolean): Qr => {
  const s = utuhkan(isi), koreksi = logo ? 'H' : 'M';
  if (!s || byteUtf8(s) > (logo ? MAKS_BYTE.logo : MAKS_BYTE.polos)) throw new Error('Isi QR kosong atau terlalu panjang');
  const q = encode(s, { ecc: koreksi, border: 0 });
  return { n: q.size, modul: q.data, koreksi };
};

export interface Logo { src: string; w: number; h: number }
export interface Rancangan { qr: Qr; gelap: string; latar: string; ajakan: string; logo?: Logo | null }

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]);
/** Satu baris tanpa karakter yang dilarang XML. */
const bersih = (s: string) => utuhkan(s).replace(/[\p{Cc}\ufffe\uffff]/gu, '').replace(/\s+/g, ' ').trim();
const f = (n: number) => +n.toFixed(3);

/* Lebar huruf Arial tebal, dibulatkan ke atas: fontnya berbeda di tiap perangkat dan teks tidak boleh keluar gambar. */
const lebar = (s: string) => [...s].reduce((n, c) => n + (/[\s.,:;!'|ijlI()[\]-]/.test(c) ? 0.38 : /[mwMW@%]/.test(c) ? 1 : /[a-z\d]/.test(c) ? 0.64 : /[\x20-\x7e]/.test(c) ? 0.82 : 1.4), 0);

/** Bagi ajakan menjadi paling banyak dua baris dengan huruf sebesar mungkin; kata dipotong hanya bila terpaksa. */
const susun = (teks: string, W: number): { baris: string[]; besar: number } => {
  const muat = W - 2, satu = Math.min(W * 0.085, muat / lebar(teks));
  if (satu >= W * 0.055) return { baris: [teks], besar: satu };
  for (let besar = W * 0.085; ; besar *= 0.94) {
    const potongKata = besar < W * 0.045;
    const baris: string[] = [''];
    for (const k of potongKata ? teks : teks.split(/(?<= )/)) {
      if (lebar((baris.at(-1)! + k).trimEnd()) * besar <= muat || !baris.at(-1)) baris[baris.length - 1] += k;
      else baris.push(k);
    }
    const L = baris.map((b) => b.trim()).filter(Boolean);
    if (L.length <= 2 && L.every((b) => lebar(b) * besar <= muat)) return { baris: L, besar };
  }
};

/** SVG mandiri. lebarPx mengisi atribut width dan height; ukuran di dalamnya memakai satuan modul. */
export const gambarQr = ({ qr, gelap, latar, ajakan, logo }: Rancangan, lebarPx = 1024): { svg: string; w: number; h: number } => {
  const salah = masalahWarna(gelap, latar);
  if (salah) throw new Error(salah);
  if (logo && qr.koreksi !== 'H') throw new Error('QR berlogo wajib memakai koreksi galat H');
  if (logo && !/^data:image\/png;base64,[a-z\d+/=]+$/i.test(logo.src)) throw new Error('Logo tidak dikenali');

  const W = qr.n + 2 * MARGIN, kata = bersih(ajakan), t = kata ? susun(kata, W) : null;
  const H = f(t ? W + (t.baris.length - 1) * t.besar * 1.25 + t.besar + MARGIN * 0.9 : W);

  // satu jalur berisi deretan modul gelap per baris, agar tidak ada garis tipis di antara modul
  let d = '';
  qr.modul.forEach((b, y) => {
    for (let x = 0; x < qr.n; x++) {
      if (!b[x]) continue;
      const x0 = x;
      while (b[x + 1]) x++;
      d += `M${x0 + MARGIN} ${y + MARGIN}h${x - x0 + 1}v1h-${x - x0 + 1}z`;
    }
  });

  let isi = `<rect width="${W}" height="${H}" fill="${latar}"/><path d="${d}" fill="${gelap}" shape-rendering="crispEdges"/>`;
  if (logo) {
    const s = qr.n * SISI_LOGO, p = (W - s) / 2, m = (s * 0.86) / Math.max(logo.w, logo.h), lw = logo.w * m, lh = logo.h * m;
    isi += `<rect data-logo="" x="${f(p)}" y="${f(p)}" width="${f(s)}" height="${f(s)}" rx="${f(s * 0.12)}" fill="${latar}"/>`
      + `<image data-logo="" x="${f((W - lw) / 2)}" y="${f((W - lh) / 2)}" width="${f(lw)}" height="${f(lh)}" href="${logo.src}"/>`;
  }
  t?.baris.forEach((b, i) => {
    isi += `<text x="${f(W / 2)}" y="${f(W + t.besar * (0.85 + i * 1.25))}" font-size="${f(t.besar)}" font-family="Arial,Helvetica,sans-serif" font-weight="700" text-anchor="middle" fill="${gelap}">${esc(b)}</text>`;
  });
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${lebarPx}" height="${Math.round((lebarPx * H) / W)}" viewBox="0 0 ${W} ${H}">${isi}</svg>`, w: W, h: H };
};
