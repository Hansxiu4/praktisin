/* Warna QR: palet aman dan pemeriksaan kontras. Pemindai membutuhkan modul gelap di atas latar terang. */

export const MIN_KONTRAS = 4.5;

export const GELAP: [string, string][] = [
  ['Hitam', '#0f172a'], ['Biru tua', '#1e3a8a'], ['Indigo', '#4338ca'], ['Ungu', '#6d28d9'], ['Hijau', '#065f46'], ['Toska', '#115e59'], ['Merah tua', '#9f1239'], ['Cokelat', '#7c2d12'],
];
export const TERANG: [string, string][] = [
  ['Putih', '#ffffff'], ['Krem', '#fef9e7'], ['Kuning muda', '#fef3c7'], ['Hijau muda', '#d1fae5'], ['Biru muda', '#e0e7ff'], ['Merah muda', '#ffe4e6'],
];

const HEX = /^#[\da-f]{6}$/i;
/** Luminans relatif menurut WCAG 2. */
const terang = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const kontras = (a: string, b: string) => {
  const [x, y] = [terang(a), terang(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

/** null bila pasangan warna aman dipindai. */
export const masalahWarna = (gelap: string, latar: string): string | null => {
  if (!HEX.test(gelap) || !HEX.test(latar)) return 'Warna tidak dikenali.';
  if (terang(gelap) >= terang(latar)) return 'Warna QR harus lebih gelap dari latarnya.';
  if (kontras(gelap, latar) < MIN_KONTRAS) return 'Beda warna QR dan latarnya kurang, sehingga kamera bisa gagal membacanya.';
  return null;
};
