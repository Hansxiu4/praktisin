/* Utilitas warna aksen dokumen. */

const rgb = (h: string): number[] => {
  const v = /^#[0-9a-f]{6}$/i.test(h) ? h : '#4F46E5';
  return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16));
};

export const mix = (a: string, b: string, t: number): string => {
  const A = rgb(a);
  const B = rgb(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
};

const lum = (h: string): number => {
  const [r, g, b] = rgb(h).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Warna teks yang terbaca di atas warna h. */
export const on = (h: string): string => (lum(h) > 0.36 ? '#0F172A' : '#FFFFFF');

/** Aksen yang aman dibaca sebagai teks di atas putih. */
export const readable = (h: string): string => {
  let i = 0;
  while (lum(h) > 0.18 && i++ < 14) h = mix(h, '#0F172A', 0.12);
  return h;
};

export const isHex = (h: unknown): h is string => typeof h === 'string' && /^#[0-9a-f]{6}$/i.test(h);
