/* Nama di dalam ZIP: jalur dibersihkan supaya tidak pernah menunjuk ke luar folder, dan file yang bisa dijalankan ditandai. */
const KONTROL = /[\p{Cc}\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu;
/** "../../etc/passwd" menjadi "etc/passwd"; "C:\\a\\b" menjadi "a/b". Tidak pernah kosong. */
export const bersihJalur = (asli: string): string => {
  const L = asli.replace(KONTROL, '').replace(/\\/g, '/').replace(/^[a-z]:(?=\/)/i, '').split('/').map((s) => s.trim().replace(/[<>:"|?*]/g, '-').replace(/[. ]+$/, '')).filter(Boolean);
  return L.join('/').slice(-400) || 'tanpa-nama';
};
const JALAN = 'exe msi msp bat cmd com scr pif cpl js jse vbs vbe wsf wsh hta ps1 psm1 jar apk xapk ipa app dmg pkg deb rpm sh bash command lnk url reg dll sys iso img docm xlsm pptm dotm xltm'.split(' ');
/** Keterangan bila file bisa menjalankan program; kosong bila tidak. */
export const bahaya = (nama: string): string => {
  const B = nama.toLowerCase().split('/').pop()!.split('.'), ext = B.length > 1 ? B[B.length - 1] : '';
  if (!JALAN.includes(ext)) return '';
  if (B.length > 2 && /^(pdf|docx?|xlsx?|pptx?|jpe?g|png|txt|mp4|zip)$/.test(B[B.length - 2])) return `Menyamar sebagai ${B[B.length - 2].toUpperCase()}, padahal program (.${ext}). Jangan dibuka.`;
  return /m$/.test(ext) && /^(doc|xls|ppt|dot|xlt)/.test(ext) ? 'Dokumen dengan makro. Buka hanya bila kamu mengenal pengirimnya.' : `Program (.${ext}). Buka hanya bila kamu mengenal pengirimnya.`;
};
