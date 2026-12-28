/* Kemampuan browser, diperiksa sebelum pengguna memilih file dan tanpa memuat pustaka video. */
export interface Dukungan { /** bisa membuat video H.264 */ kompres: boolean; /** bisa membuka suara menjadi gelombang mentah */ suara: boolean; dasar: boolean }

const bisaH264 = async () => {
  if (typeof VideoEncoder === 'undefined' || typeof VideoDecoder === 'undefined') return false;
  for (const codec of ['avc1.640028', 'avc1.42e01f'])
    if ((await VideoEncoder.isConfigSupported({ codec, width: 1280, height: 720, bitrate: 3e6, framerate: 30 }).catch(() => null))?.supported) return true;
  return false;
};
export const cekDukungan = async (): Promise<Dukungan> => {
  const dasar = typeof Worker !== 'undefined' && typeof WritableStream !== 'undefined';
  return { dasar, kompres: dasar && await bisaH264(), suara: dasar && typeof AudioDecoder !== 'undefined' };
};
export const SARAN = 'Buka halaman ini di Chrome atau Edge versi terbaru, atau Safari 16.4 ke atas.';
