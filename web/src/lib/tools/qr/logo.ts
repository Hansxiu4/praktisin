/* Pemeriksaan berkas logo dari byte awalnya, bukan dari nama atau tipe yang dilaporkan. SVG ditolak karena bisa memuat
   skrip dan tautan luar. */
export const MAKS_LOGO = 5_000_000;

export const jenisLogo = (b: Uint8Array): 'png' | 'jpg' | 'webp' | null => {
  const s = String.fromCharCode(...b.subarray(0, 12));
  if (s.startsWith('\x89PNG\r\n\x1a\n')) return 'png';
  if (s.startsWith('\xff\xd8\xff')) return 'jpg';
  if (s.startsWith('RIFF') && s.slice(8) === 'WEBP') return 'webp';
  return null;
};

/** awal: potongan pertama berkas (cukup 1 KB); ukuran: besar seluruh berkas. */
export const masalahLogo = (awal: Uint8Array, ukuran: number): string | null => {
  if (/<svg|<\?xml/i.test(String.fromCharCode(...awal.subarray(0, 1024)))) return 'Logo SVG belum bisa dipakai. Simpan dulu sebagai PNG.';
  if (!jenisLogo(awal)) return 'Berkas ini bukan gambar PNG, JPG, atau WebP.';
  if (ukuran > MAKS_LOGO) return 'Ukuran logo melebihi 5 MB. Kecilkan dulu gambarnya.';
  return null;
};
