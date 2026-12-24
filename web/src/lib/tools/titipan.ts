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
