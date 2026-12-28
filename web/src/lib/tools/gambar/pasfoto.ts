/* Pas foto: ukuran cetak dan susunan di lembar. Semua panjang dalam cm. */
export type Kertas = '4r' | 'a4';
/** `tepi`: jarak aman dari pinggir kertas, supaya foto tidak terpotong printer */
export const KERTAS: Record<Kertas, { nama: string; ukuran: [number, number]; tepi: number }> = {
  '4r': { nama: '4R', ukuran: [10.16, 15.24], tepi: 0.3 },
  a4: { nama: 'A4', ukuran: [21, 29.7], tepi: 0.8 },
};
export const DPI = 300;
/** Jarak antarfoto, tempat gunting lewat. */
const SELA = 0.2;

export const pxCetak = (cm: number): number => Math.round(cm / 2.54 * DPI);
/** Resolusi sebenarnya bila `px` piksel dicetak selebar `cm`. */
export const dpiCetak = (px: number, cm: number): number => Math.round(px / cm * 2.54);

export interface Jatah { w: number; h: number; n: number }
export interface Lembar { w: number; h: number; letak: { i: number; x: number; y: number }[]; sisa: number }

const susun = (W: number, H: number, tepi: number, L: Jatah[]): Lembar => {
  const rak: { x: number; y: number; h: number }[] = [], letak: Lembar['letak'] = [], e = 1e-9;
  let bawah = tepi, sisa = 0, kanan = tepi;
  for (const { i, w, h, n } of L.map((j, i) => ({ ...j, i })).sort((a, b) => b.h - a.h || b.w - a.w)) for (let k = 0; k < n; k++) {
    let r = rak.find((x) => x.h + e >= h && x.x + w <= W - tepi + e);
    if (!r && bawah + h <= H - tepi + e && tepi + w <= W - tepi + e) {
      r = { x: tepi, y: bawah, h };
      rak.push(r);
      bawah += h + SELA;
    }
    if (!r) { sisa++; continue; }
    letak.push({ i, x: r.x, y: r.y });
    kanan = Math.max(kanan, r.x + w);
    r.x += w + SELA;
  }
  // rata tengah
  const gx = (W - tepi - kanan) / 2, gy = rak.length ? (H - tepi - (bawah - SELA)) / 2 : 0;
  return { w: W, h: H, letak: letak.map((p) => ({ ...p, x: p.x + gx, y: p.y + gy })), sisa };
};

/** Susun foto di satu lembar, tegak atau mendatar: dipilih yang memuat paling banyak. */
export const susunLembar = (k: Kertas, L: Jatah[]): Lembar => {
  const { ukuran: [a, b], tepi } = KERTAS[k], tegak = susun(a, b, tepi, L);
  if (!tegak.sisa) return tegak;
  const datar = susun(b, a, tepi, L);
  return datar.sisa < tegak.sisa ? datar : tegak;
};

/** Jumlah terbanyak untuk ukuran ke-i yang muat bersama jatah lainnya. */
export const muatPenuh = (k: Kertas, L: Jatah[], i: number): number => {
  let n = 0;
  while (n < 150 && !susunLembar(k, L.map((j, x) => (x === i ? { ...j, n: n + 1 } : j))).sisa) n++;
  return n;
};
