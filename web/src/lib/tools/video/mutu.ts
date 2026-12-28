/* Laju bit dan perkiraan ukuran. Murni hitungan, dipakai halaman (perkiraan) dan Worker (pengompresan). */
export type MutuVideo = 'tinggi' | 'seimbang' | 'kecil';
export interface Sumber {
  /** ukuran hasil dalam piksel */
  w: number; h: number; fps: number; detik: number;
  /** laju bit video dan suara di file asal, bit per detik */
  laju: number; suara: number;
}

const KALI: Record<MutuVideo, number> = { tinggi: 2, seimbang: 1, kecil: 0.45 };
/** Di bawah ini gambar 1080p sudah pecah menjadi kotak-kotak, jadi target yang membutuhkannya ditolak. */
const TERENDAH = 0.2;
/** Detail tidak bertambah selurus jumlah piksel atau frame, jadi laju tumbuh lebih lambat daripada keduanya. */
const dasar = (w: number, h: number, fps: number) => 5e6 * (w * h / (1920 * 1080)) ** 0.75 * (Math.min(120, Math.max(fps, 10)) / 30) ** 0.5;

/** Tidak pernah lebih tinggi daripada aslinya: detail yang tidak ada tidak bisa ditambahkan. */
export const lajuMutu = (s: Sumber, m: MutuVideo) => Math.round(Math.min(dasar(s.w, s.h, s.fps) * KALI[m], s.laju));
/** Keterangan tiap frame dan potongan suara di dalam MP4. */
const rangka = (s: Sumber) => 4000 + s.detik * (s.fps * 14 + (s.suara ? 47 * 8 : 0));
export const perkiraan = (s: Sumber, laju: number) => Math.round((laju + s.suara) / 8 * s.detik + rangka(s));

/** Laju video supaya hasilnya muat di `target` byte, dengan cadangan 4% untuk ayunan encoder. */
export const lajuTarget = (s: Sumber, target: number) => Math.floor(Math.min((target * 0.96 - rangka(s)) * 8 / s.detik - s.suara, s.laju));
export const lajuTerendah = (s: Sumber) => Math.min(dasar(s.w, s.h, s.fps) * TERENDAH, s.laju);
/** Target terkecil yang masuk akal, MB (1 MB = 1.000.000 byte). */
export const targetTerkecil = (s: Sumber) => Math.max(1, Math.ceil(((lajuTerendah(s) + s.suara) * s.detik / 8 + rangka(s)) / 0.96 / 1e6));

/** Isian target dalam MB: 1 sampai 1.000, boleh satu angka di belakang koma. null bila tidak jelas. */
export const bacaTargetMb = (s: string): number | null => {
  const m = /^\s*(\d{1,4})(?:[.,](\d))?\s*(?:mb)?\s*$/i.exec(s), n = m ? +`${m[1]}.${m[2] ?? 0}` : 0;
  return n >= 1 && n <= 1000 ? Math.round(n * 1e6) : null;
};

/** H.264 butuh sisi genap. */
const genap = (n: number) => Math.max(2, 2 * Math.ceil(n / 2));
/** Pilihan sisi pendek yang lebih kecil daripada videonya. */
export const PILIHAN_SISI = [1080, 720, 480];
export const sisiBisa = (w: number, h: number) => PILIHAN_SISI.filter((s) => s < Math.min(w, h));
/** Ukuran hasil. Tanpa `sisi` resolusinya tetap; sisi ganjil dibulatkan ke atas satu piksel. */
export const ukuranHasil = (w: number, h: number, sisi?: number | null): [number, number] => {
  const p = sisi && sisi < Math.min(w, h) ? sisi / Math.min(w, h) : 1;
  return p === 1 ? [genap(w), genap(h)] : w < h ? [genap(sisi!), 2 * Math.round(h * p / 2)] : [2 * Math.round(w * p / 2), genap(sisi!)];
};
