/* Menulis dan membaca posisi video: menit:detik,persepuluh. */
/** 62.54 menjadi "1:02,5". */
export const tulisWaktu = (d: number): string => {
  const n = Math.max(0, Math.round(d * 10)), dt = Math.floor(n / 10), j = Math.floor(dt / 3600), m = Math.floor(dt / 60) % 60, s = String(dt % 60).padStart(2, '0');
  return `${j ? `${j}:${String(m).padStart(2, '0')}` : m}:${s},${n % 10}`;
};
/** "1:02,5", "1:02:03", atau "62,5" (detik) menjadi detik. null bila tidak jelas. */
export const bacaWaktu = (s: string): number | null => {
  const m = /^\s*(?:(?:(\d{1,2}):)?(\d{1,3}):)?(\d{1,5})(?:[.,](\d{1,3}))?\s*$/.exec(s);
  if (!m || (m[2] !== undefined && (m[3].length > 2 || +m[3] > 59)) || (m[1] !== undefined && +m[2] > 59)) return null;
  return +(m[1] ?? 0) * 3600 + +(m[2] ?? 0) * 60 + +`${m[3]}.${m[4] ?? 0}`;
};
/** Lama proses untuk dibaca sekilas. */
export const sebutLama = (d: number): string => (d < 10 ? 'beberapa detik' : d < 55 ? `sekitar ${Math.ceil(d / 5) * 5} detik` : `sekitar ${Math.max(1, Math.round(d / 60))} menit`);

/** Frame kunci terakhir pada atau sebelum `d`: hanya dari sana video bisa dipotong tanpa dikompres ulang. */
export const kunciSebelum = (kunci: number[], d: number): number => {
  let a = 0, b = kunci.length;
  while (a < b) { const t = (a + b) >> 1; if (kunci[t] <= d + 1e-4) a = t + 1; else b = t; }
  return kunci[Math.max(0, a - 1)] ?? 0;
};
