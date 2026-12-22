/* Pilihan format unduhan dan format terakhir yang dipakai per jenis dokumen. */
export type Fmt = 'pdf' | 'png' | 'png300' | 'jpg';
export type Choice = Fmt | 'share-pdf' | 'share-jpg';

export interface ImageFmt { type: 'png' | 'jpg'; dpi: number; mime: string; ext: string; label: string }
export const IMAGE: Record<Exclude<Fmt, 'pdf'>, ImageFmt> = {
  png: { type: 'png', dpi: 150, mime: 'image/png', ext: 'png', label: 'PNG' },
  png300: { type: 'png', dpi: 300, mime: 'image/png', ext: 'png', label: 'PNG' },
  jpg: { type: 'jpg', dpi: 150, mime: 'image/jpeg', ext: 'jpg', label: 'JPG' },
};
export const JPG_QUALITY = 0.9;

export const FORMAT_PREFIX = 'praktisin.format.';
const CHOICES: Choice[] = ['pdf', 'png', 'png300', 'jpg', 'share-pdf', 'share-jpg'];

export const lastChoice = (id: string): Choice | null => {
  try {
    const v = localStorage.getItem(FORMAT_PREFIX + id) as Choice | null;
    return v && CHOICES.includes(v) ? v : null;
  } catch {
    return null;
  }
};
export const rememberChoice = (id: string, c: Choice) => {
  try {
    localStorage.setItem(FORMAT_PREFIX + id, c);
  } catch {
    /* penyimpanan tidak tersedia: cukup tidak diingat */
  }
};
