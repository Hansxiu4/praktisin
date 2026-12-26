/* Canvas untuk tool gambar: menggambar pada ukuran penuh, mengodekan, dan memeriksa hasilnya. Dipakai di Worker maupun di halaman. */
import { MATRIKS } from './exif';
import { GalatFile, latin } from './jenis';
import type { Gambar } from './periksa';
import { bacaWebp } from './webp';

export const TIPE = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', dng: 'image/x-adobe-dng' };
export const MAKS_SISI_JPG = 65535;
export const TIDAK_SANGGUP = 'Perangkat ini tidak sanggup membuka gambar pada resolusi penuh. Gambar tidak diperkecil diam-diam; coba di komputer.';
export type Kanvas = OffscreenCanvas | HTMLCanvasElement;
type Konteks = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

/** Gambar pada ukuran penuh dengan orientasi diterapkan. `latar` mengisi bagian yang tembus. */
export const lukis = async (g: Gambar, p3: boolean, latar?: string): Promise<Kanvas> => {
  const s = await (g.buka?.() ?? createImageBitmap(new Blob(g.bersih(), { type: TIPE[g.jenis] }))).catch((e: Error) => {
    throw e instanceof GalatFile ? e : new GalatFile('Gambar ini tidak bisa dibuka. Filenya rusak, atau terlalu besar untuk perangkat ini.');
  });
  const tegak = s instanceof ImageData;
  const k: Kanvas = typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(1, 1);
  try {
    if (s.width !== (tegak ? g.w : g.w0) || s.height !== (tegak ? g.h : g.h0)) throw new GalatFile(TIDAK_SANGGUP);
    k.width = g.w;
    k.height = g.h;
    // willReadFrequently: digambar di CPU, sehingga piksel tidak melewati pembulatan atau batas tekstur GPU
    const c = k.getContext('2d', { willReadFrequently: true, colorSpace: p3 ? 'display-p3' : 'srgb' }) as Konteks | null;
    const alfa = (x: number, y: number) => c!.getImageData(x, y, 1, 1).data[3];
    // canvas yang melewati batas perangkat tetap kosong tanpa galat: coba dulu titik terjauhnya
    c?.fillRect(g.w - 1, g.h - 1, 1, 1);
    if (!c || alfa(g.w - 1, g.h - 1) !== 255) throw new GalatFile(TIDAK_SANGGUP);
    c.clearRect(0, 0, g.w, g.h);
    if (tegak) c.putImageData(s, 0, 0);
    else {
      const [a, b, d, e, x, y] = MATRIKS[g.orient];
      c.imageSmoothingEnabled = false;
      c.setTransform(a, b, d, e, x * g.w, y * g.h);
      c.drawImage(s, 0, 0);
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
    if ((g.jenis === 'jpg' || g.alfa === false) && [[0, 0], [g.w - 1, 0], [0, g.h - 1], [g.w - 1, g.h - 1], [g.w >> 1, g.h >> 1]].some(([u, v]) => alfa(u, v) !== 255)) throw new GalatFile(TIDAK_SANGGUP);
    if (latar) {
      c.globalCompositeOperation = 'destination-over';
      c.fillStyle = latar;
      c.fillRect(0, 0, g.w, g.h);
    }
    return k;
  } catch (e) {
    lepas(k);
    throw e instanceof GalatFile ? e : new GalatFile(TIDAK_SANGGUP);
  } finally {
    if (!tegak) s.close();
  }
};
export const lepas = (k: Kanvas) => { k.width = k.height = 0; };

export const kodekan = (k: Kanvas, type: string, quality?: number): Promise<Blob | null> =>
  'convertToBlob' in k ? k.convertToBlob({ type, quality }).catch(() => null) : new Promise((ok) => k.toBlob(ok, type, quality));

/** Pastikan berkas hasil utuh dan ukurannya benar. Mengembalikan true bila memuat profil warna. */
export const periksaHasil = async (b: Blob | null, ke: 'jpg' | 'png' | 'webp', w: number, h: number): Promise<boolean> => {
  const salah = new GalatFile('Hasilnya tidak lengkap, jadi tidak disimpan. Coba lagi dengan lebih sedikit file.');
  if (!b || b.type !== TIPE[ke] || b.size < 40) throw salah;
  const awal = new Uint8Array(await b.slice(0, 65536).arrayBuffer()), akhir = new Uint8Array(await b.slice(-8).arrayBuffer());
  const v = new DataView(awal.buffer);
  let ukuran = [0, 0];
  if (ke === 'png' && latin(akhir, 0, 4) === 'IEND') ukuran = [v.getUint32(16), v.getUint32(20)];
  if (ke === 'jpg' && akhir[6] === 0xff && akhir[7] === 0xd9)
    for (let p = 2; p + 9 < awal.length; p += 2 + v.getUint16(p + 2)) if (awal[p + 1] >= 0xc0 && awal[p + 1] <= 0xc2) { ukuran = [v.getUint16(p + 7), v.getUint16(p + 5)]; break; }
  if (ke === 'webp') { const x = bacaWebp(new Uint8Array(await b.arrayBuffer())); ukuran = [x.w, x.h]; }
  if (ukuran[0] !== w || ukuran[1] !== h) throw salah;
  return /iCCP|cICP|ICC_PROFILE/.test(latin(awal, 0, 4096));
};

/** Salinan yang diperkecil. Dibagi dua berulang kali supaya garis tipis tidak hilang. */
export const perkecil = (k: Kanvas, w: number, h: number, p3: boolean): Kanvas => {
  let kini = k;
  for (;;) {
    const lw = Math.max(w, Math.ceil(kini.width / 2)), lh = Math.max(h, Math.ceil(kini.height / 2));
    const o: Kanvas = typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(1, 1);
    o.width = lw;
    o.height = lh;
    const c = o.getContext('2d', { willReadFrequently: true, colorSpace: p3 ? 'display-p3' : 'srgb' }) as Konteks | null;
    if (!c) throw new GalatFile(TIDAK_SANGGUP);
    c.imageSmoothingQuality = 'high';
    c.drawImage(kini, 0, 0, lw, lh);
    if (kini !== k) lepas(kini);
    if (lw === w && lh === h) return o;
    kini = o;
  }
};
