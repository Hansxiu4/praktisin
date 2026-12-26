/* Sidik isi PDF buatan Praktisin: sama untuk dokumen yang sama walau diunduh ulang, karena waktu pembuatan dan nomor
   acaknya diabaikan. */
export const sidikPdf = async (f: Blob): Promise<string> => {
  const s = new TextDecoder('latin1').decode(await f.arrayBuffer()).replace(/\/(CreationDate|ModDate) ?\([^)]*\)/g, '').replace(/\/ID ?\[[^\]]*\]/g, '');
  // lapisan cadangan bila Web Crypto tidak ada (halaman tanpa HTTPS): isi itu sendiri menjadi sidiknya
  if (!globalThis.crypto?.subtle) return s;
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), (x) => x.toString(16).padStart(2, '0')).join('');
};
