/* PDF ke Gambar: satu halaman menjadi satu JPG atau PNG pada dpi yang diminta. Tidak pernah diperkecil diam-diam. */
import { setJpegDpi, setPngDpi } from '@/lib/export/bytes';
import { BATAS } from '../gambar/batas';
import { GalatFile, type Byte } from '../gambar/jenis';
import { kodekan, lepas, periksaHasil, TIDAK_SANGGUP, TIPE } from '../gambar/kanvas';
import { ukuranPiksel } from '../gambar/nama';
import { Dihentikan, Penampil } from './penampil';

export const DPI = [150, 300, 600] as const;
export interface OpsiGambarPdf { jenis: 'jpg' | 'png'; dpi: number }
export interface HasilHalaman { blob: Blob; w: number; h: number; catatan: string }

export const cekUkuran = (w: number, h: number, dpi: number) => {
  if (w * h > BATAS.piksel) throw new GalatFile(`Pada ${dpi} dpi halaman ini menjadi ${ukuranPiksel(w, h)}, melebihi batas 50 MP. Pilih dpi yang lebih kecil.`);
};
/** "laporan-hal-03.jpg": angkanya sama panjang supaya urutannya benar di folder mana pun. */
export const namaHalaman = (dasar: string, n: number, jumlah: number, jenis: string) => `${dasar}-hal-${String(n + 1).padStart(String(jumlah).length, '0')}.${jenis}`;

const KURANG = 'Sebagian isi halaman ini rusak dan mungkin tidak tampil. Bandingkan dengan PDF aslinya.';

export class KeGambar {
  private ketat: Promise<Penampil> | null = null;
  private longgar: Promise<Penampil> | null = null;
  constructor(private isi: Blob, private o: OpsiGambarPdf) {}

  private async lukis(P: Penampil, n: number, batal: AbortSignal): Promise<HasilHalaman> {
    const { jenis, dpi } = this.o, k = document.createElement('canvas');
    try {
      const lengkap = await P.lukis(n, k, () => dpi / 72, batal, (w, h) => {
        cekUkuran(w, h, dpi);
        k.width = w;
        k.height = h;
        // canvas yang melewati batas perangkat tetap kosong tanpa galat: coba dulu titik terjauhnya
        const c = k.getContext('2d', { alpha: false, willReadFrequently: true });
        if (c) c.fillStyle = '#f00';
        c?.fillRect(w - 1, h - 1, 1, 1);
        if (c?.getImageData(w - 1, h - 1, 1, 1).data[0] !== 255) throw new GalatFile(TIDAK_SANGGUP);
      });
      const w = k.width, h = k.height, b = await kodekan(k, TIPE[jenis], jenis === 'jpg' ? 0.95 : undefined);
      if (batal.aborted) throw new Dihentikan();
      await periksaHasil(b, jenis, w, h);
      const byte = new Uint8Array(await b!.arrayBuffer());
      return { blob: new Blob([(jenis === 'png' ? setPngDpi(byte, dpi) : setJpegDpi(byte, dpi)) as Byte], { type: TIPE[jenis] }), w, h, catatan: lengkap ? '' : KURANG };
    } finally {
      lepas(k);
    }
  }
  /** Halaman yang sebagian isinya rusak tetap dibuat, tetapi selalu dengan peringatan. */
  async halaman(n: number, batal: AbortSignal): Promise<HasilHalaman> {
    try {
      return await this.lukis(await (this.ketat ??= Penampil.buka(this.isi, true)), n, batal);
    } catch (e) {
      if (e instanceof Dihentikan || !(e instanceof GalatFile) || /50 MP|sanggup/.test(e.message)) throw e;
      return { ...(await this.lukis(await (this.longgar ??= Penampil.buka(this.isi)), n, batal)), catatan: KURANG };
    }
  }
  tutup() { for (const p of [this.ketat, this.longgar]) void p?.then((x) => x.tutup(), () => {}); }
}
