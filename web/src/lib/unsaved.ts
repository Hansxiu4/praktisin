/* Penanda "ada isian belum disimpan" tanpa bergantung pada store dokumen.
   lib/store.ts mendaftarkan pemeriksanya saat dimuat. Halaman yang tidak memuat store (mis. /tools/ yang dibuka
   langsung) memang tidak punya isian dokumen, sehingga jawabannya false. */
let probe: () => boolean = () => false;

export const watchUnsaved = (fn: () => boolean) => { probe = fn; };
export const hasUnsaved = () => probe();
