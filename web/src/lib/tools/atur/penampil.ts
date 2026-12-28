/* Menggambar halaman PDF dengan pdf.js, dimuat hanya saat dibutuhkan. Worker, cMap, font, dan pembaca gambarnya dari domain sendiri.
   Skrip di dalam PDF tidak dijalankan: mesin skripnya tidak pernah dimuat. Hanya untuk tampilan dan PDF ke Gambar; hasil PDF
   selalu disalin oleh lib/tools/gabung/pdf.ts. */
import type { PDFDocumentLoadingTask, PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { BASE_PATH } from '@/lib/site';
import { GalatFile } from '../gambar/jenis';

const RUSAK_TAMPIL = 'Halaman PDF ini tidak bisa ditampilkan. Filenya mungkin rusak; buka di aplikasi lain, cetak ke PDF, lalu coba lagi.';
export class Dihentikan extends Error {}
/** Ukuran halaman dalam pt sesudah putaran aslinya, menjadi skala gambar. */
export type Skala = (w: number, h: number) => number;

export class Penampil {
  /** gambar kecil dikerjakan bergantian supaya halaman tetap lancar */
  private rantai: Promise<unknown> = Promise.resolve();
  private constructor(private doc: PDFDocumentProxy, private tugas: PDFDocumentLoadingTask, private w: Worker, private mati: Promise<never>) {}

  /** `ketat`: halaman yang isinya sebagian rusak menjadi galat, bukan digambar tanpa bagian itu. */
  static async buka(isi: Blob, ketat = false): Promise<Penampil> {
    const [L, data] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), isi.arrayBuffer()]);
    const w = new Worker(new URL('./tampil.worker.ts', import.meta.url), { type: 'module' });
    const mati = new Promise<never>((_, no) => { w.onerror = (e) => { e.preventDefault(); no(new Error('Perangkat kehabisan memori saat membaca PDF ini. Tutup tab lain, lalu coba lagi.')); }; });
    mati.catch(() => {});
    const url = `${BASE_PATH}/pdfjs/${L.version}/`;
    const tugas = L.getDocument({
      data: new Uint8Array(data), worker: L.PDFWorker.create({ port: w }), stopAtErrors: ketat, verbosity: 0, enableXfa: false,
      cMapUrl: `${url}cmaps/`, standardFontDataUrl: `${url}standard_fonts/`, wasmUrl: `${url}wasm/`, iccUrl: `${url}iccs/`,
    });
    try {
      return new Penampil(await Promise.race([tugas.promise, mati]), tugas, w, mati);
    } catch (e) {
      w.terminate();
      throw /memori/.test((e as Error).message) ? e : new GalatFile(RUSAK_TAMPIL);
    }
  }
  get jumlah() { return this.doc.numPages; }

  /** pdf.js melewatkan gambar yang tidak bisa dibuka tanpa galat; isinya tercatat `null`. Gambar yang dipakai banyak halaman
      tercatat di dokumen, jadi dicocokkan dulu dengan isi halaman ini. */
  private async adaYangHilang(p: PDFPageProxy): Promise<boolean> {
    const kosong = (o: Iterable<unknown[]>) => [...o].filter(([id, d]) => d === null && /^(img|mask)_|_img_/.test(String(id))).map(([id]) => String(id));
    if (kosong(p.objs).length) return true;
    const bersama = new Set(kosong(p.commonObjs));
    return !!bersama.size && (await p.getOperatorList()).argsArray.some((a: unknown) => Array.isArray(a) && bersama.has(String(a[0])));
  }

  /** Gambar halaman ke-n (mulai 0). `siapkan` menerima ukuran piksel akhir sebelum menggambar, dan boleh melempar.
      Mengembalikan false bila ada gambar di halaman itu yang tidak bisa dibuka. */
  async lukis(n: number, k: HTMLCanvasElement, skala: Skala, batal?: AbortSignal, siapkan?: (w: number, h: number) => void): Promise<boolean> {
    const cek = () => { if (batal?.aborted) throw new Dihentikan(); };
    cek();
    const p = await Promise.race([this.doc.getPage(n + 1), this.mati]);
    cek();
    const d = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: skala(d.width, d.height) });
    const w = Math.max(1, Math.round(v.width)), h = Math.max(1, Math.round(v.height));
    siapkan?.(w, h);
    k.width = w;
    k.height = h;
    const t = p.render({ canvas: k, viewport: v }), henti = () => t.cancel();
    batal?.addEventListener('abort', henti);
    try {
      await Promise.race([t.promise, this.mati]);
      return !(await this.adaYangHilang(p));
    } catch (e) {
      cek();
      throw /memori/.test((e as Error).message) ? e : new GalatFile(RUSAK_TAMPIL);
    } finally {
      batal?.removeEventListener('abort', henti);
      p.cleanup();
    }
  }
  /** Gambar kecil: satu demi satu, dan yang sudah tidak terlihat dilewati. */
  kecil(n: number, k: HTMLCanvasElement, sisi: number, batal: AbortSignal): Promise<unknown> {
    const h = this.rantai.then(() => this.lukis(n, k, (w, t) => sisi / Math.max(w, t), batal));
    this.rantai = h.catch(() => {});
    return h;
  }
  tutup() { void this.tugas.destroy().catch(() => {}).finally(() => this.w.terminate()); }
}
