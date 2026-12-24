/* Link wa.me, hitungan huruf pesan, dan potongan *tebal* untuk pratinjau. */

export const MAKS_PESAN = 1000;
/** Jumlah karakter menurut Unicode: emoji sederhana dihitung satu. */
export const hurufPesan = (s: string) => [...s].length;

/** Ganti separuh emoji (terpotong saat menempel) yang tidak bisa dikodekan. */
export const utuhkan = (s: string) => s.replace(/\p{Cs}/gu, '\ufffd');

/** nomor dari bacaNomor: hanya angka, diawali kode negara. */
export const linkWa = (nomor: string, pesan: string) => `https://wa.me/${nomor}${pesan.trim() ? `?text=${encodeURIComponent(utuhkan(pesan))}` : ''}`;

export interface Potongan { teks: string; tebal: boolean }
const TEBAL = /(?<![\p{L}\p{N}*])\*(?![\s*])([^*\n]*[^*\s])\*(?![\p{L}\p{N}*])/gu;
/** Pecah pesan menjadi teks biasa dan *tebal* seperti yang ditampilkan WhatsApp. */
export const potongTebal = (s: string): Potongan[] => {
  const L: Potongan[] = [];
  let i = 0;
  for (const m of s.matchAll(TEBAL)) {
    if (m.index > i) L.push({ teks: s.slice(i, m.index), tebal: false });
    L.push({ teks: m[1], tebal: true });
    i = m.index + m[0].length;
  }
  if (i < s.length) L.push({ teks: s.slice(i), tebal: false });
  return L;
};

export const CONTOH_PESAN = [
  { nama: 'Tanya produk', pesan: 'Halo, saya mau tanya soal produknya.\nApakah masih tersedia?' },
  { nama: 'Pesan barang', pesan: 'Halo, saya mau pesan:\n*Barang:* \n*Jumlah:* \n*Alamat kirim:* ' },
  { nama: 'Konfirmasi pembayaran', pesan: 'Halo, saya sudah transfer.\n*Nomor invoice:* \n*Atas nama:* ' },
];
