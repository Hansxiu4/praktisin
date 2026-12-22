import metrics from './font-metrics.json';

/** Font dokumen. Lebar glyph dimuat langsung (kecil); berkas TTF dimuat lazy dari /fonts/doc. */
export type FontKey = 'jakarta' | 'inter' | 'lora' | 'playfair';
export type Weight = 400 | 700;

type Table = Record<string, number>;
interface FontMetric {
  label: string;
  '400': Table;
  '700': Table;
}

export const FONTS = metrics as Record<FontKey, FontMetric>;
export const FONT_KEYS = Object.keys(FONTS) as FontKey[];

export const widths = (f: string, w: number): Table => {
  const m = FONTS[f as FontKey] || FONTS.jakarta;
  return w === 700 ? m['700'] : m['400'];
};

export const fontLabel = (f: FontKey): string => FONTS[f].label;

/** Nama font di PDF. Subset Lora dan Playfair Display adalah versi turunan, jadi tidak boleh memakai Reserved Font Name
    OFL: namanya Praktisin Serif dan Praktisin Display. Kunci internal ('lora', 'playfair') tetap sebagai ID data agar
    draf lama terbuka dengan font yang sama. Font lain memakai kuncinya seperti sebelumnya. */
const PDF_NAMES: Partial<Record<FontKey, string>> = { lora: 'PraktisinSerif', playfair: 'PraktisinDisplay' };
export const pdfFontName = (f: string): string => PDF_NAMES[f as FontKey] ?? f;

/** Lokasi berkas TTF untuk renderer PDF dan @font-face pratinjau (mengikuti subpath NEXT_PUBLIC_BASE_PATH). */
const BASE = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/+$/, '');
export const fontUrl = (f: string, w: number): string => `${BASE}/fonts/doc/${f}-${w}.ttf`;
