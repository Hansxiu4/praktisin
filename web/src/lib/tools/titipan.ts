/* Menitipkan isian dari Link WhatsApp ke QR Code lewat memori: tidak lewat URL atau penyimpanan browser, dan hilang
   setelah diambil atau saat halaman dimuat ulang. */
export interface TitipanWa { nomor: string; pesan: string }

let titipan: TitipanWa | null = null;

export const titip = (t: TitipanWa) => { titipan = t; };
export const ambil = (): TitipanWa | null => {
  const t = titipan;
  titipan = null;
  return t;
};

/* File yang dibawa antartool gambar, mis. JPG yang dimasukkan ke PNG ke JPG. Juga hanya di memori dan sekali ambil. */
let berkas: File[] = [];
export const titipBerkas = (L: File[]) => { berkas = L; };
export const ambilBerkas = (): File[] => {
  const L = berkas;
  berkas = [];
  return L;
};

/* Pas foto yang dibawa ke formulir CV. */
let fotoCv: File | null = null;
export const titipFoto = (f: File) => { fotoCv = f; };
export const ambilFoto = (): File | null => {
  const f = fotoCv;
  fotoCv = null;
  return f;
};

/* PDF dokumen yang dibawa dari dialog sukses ke Gabung PDF. */
export interface TitipanPdf { file: File; /** masih memuat data contoh */ contoh: boolean }
let pdf: TitipanPdf[] = [];
export const titipPdf = (t: TitipanPdf) => { pdf = [t]; };
export const ambilPdf = (): TitipanPdf[] => {
  const L = pdf;
  pdf = [];
  return L;
};
