/* Batas video. Berasal dari hasil ukur (1080p 1 menit: 9 detik, 5 menit: 45 detik, 4K 1 menit: 33 detik di laptop) dan sengaja
   lebih ketat di HP, yang memorinya kecil dan cepat panas. Nilai komputer sama dengan `accept` di lib/tools/registry.ts. */
const MB = 1024 ** 2;
export interface BatasVideo {
  file: number;
  /** panjang video yang dikompres ulang, detik */
  detik: number;
  /** panjang suara yang diubah ke WAV, detik */
  wav: number;
}
export const BATAS_VIDEO: BatasVideo = { file: 1024 * MB, detik: 600, wav: 1800 };
export const BATAS_HP: BatasVideo = { file: 500 * MB, detik: 300, wav: 900 };

/** Layar sentuh sebagai penunjuk utama: HP dan tablet. */
export const diHp = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
export const sebutBatas = (b: BatasVideo) => `${b.file >= 1024 * MB ? `${b.file / 1024 / MB} GB` : `${b.file / MB} MB`}`;
export const terlaluBesar = (ukuran: number, b: BatasVideo) => (ukuran > b.file ? `Ukuran video melebihi ${sebutBatas(b)}${b === BATAS_HP ? ' di HP. Coba di komputer, atau pakai video yang lebih pendek.' : '. Pakai video yang lebih pendek.'}` : '');
export const terlaluPanjang = (detik: number, batas: number, b: BatasVideo, saran: string) => (detik > batas + 0.5 ? `Maksimal ${batas / 60} menit${b === BATAS_HP ? ' di HP' : ''} sekali proses. ${saran}` : '');
