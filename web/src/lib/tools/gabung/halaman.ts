/* Pilihan halaman seperti "1-3, 5". Yang salah dijelaskan, tidak pernah ditebak. */
export interface Rentang { /** nomor halaman mulai dari 0, sesuai urutan yang ditulis */ halaman: number[]; galat: string }

const CONTOH = 'Contoh: 1-3, 5.';

export const bacaRentang = (teks: string, jumlah: number): Rentang => {
  const salah = (galat: string): Rentang => ({ halaman: [], galat });
  const s = teks.trim().replace(/,$/, '');
  if (!teks.trim()) return { halaman: Array.from({ length: jumlah }, (_, i) => i), galat: '' };
  const L: number[] = [], ada = new Set<number>();
  for (const bagian of s.split(',')) {
    const m = bagian.match(/^\s*(\d+)(?:\s*[-–—]\s*(\d+))?\s*$/);
    if (!m) return salah(`Tulis nomor halaman, tanda hubung, dan koma saja. ${CONTOH}`);
    const a = Number(m[1]), b = Number(m[2] ?? m[1]);
    if (!a || !b) return salah(`Nomor halaman dimulai dari 1. ${CONTOH}`);
    if (Math.max(a, b) > jumlah) return salah(`Halaman ${a > jumlah ? m[1] : m[2]} tidak ada. PDF ini punya ${jumlah} halaman.`);
    if (a > b) return salah(`Rentang ${a}-${b} terbalik. Tulis ${b}-${a}.`);
    for (let i = a; i <= b; i++) {
      if (ada.has(i)) return salah(`Halaman ${i} ditulis dua kali. Tulis sekali saja.`);
      ada.add(i);
      L.push(i - 1);
    }
  }
  return { halaman: L, galat: '' };
};
