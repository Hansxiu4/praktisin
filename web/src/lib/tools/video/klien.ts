/* Penghubung halaman dengan Worker video. Satu pekerjaan pada satu waktu, masing-masing di Worker baru: `hentikan` mengakhirinya
   seketika tanpa hasil sebagian, dan memori encoder selalu dilepas. */
import { Batal } from '../gambar/klien';
import type { JawabanVideo, MajuVideo, PerintahVideo } from './proses';

export { Batal };
const MEMORI = 'Perangkat kehabisan memori. Tutup tab lain, atau pakai video yang lebih pendek.';
const MUAT = 'Alat ini gagal dimuat. Periksa koneksi internetmu, lalu coba lagi.';
/** Encoder perangkat keras kadang berhenti menjawab. */
const MACET = 60, DETAK = 5;

export class PekerjaVideo {
  private henti: ((e: Error) => void) | null = null;
  private hidup = true;

  /** Untuk useEffect. Ditunda satu giliran karena mode ketat React melepas lalu memasang lagi seketika. */
  pakai() {
    this.hidup = true;
    return () => { this.hidup = false; setTimeout(() => { if (!this.hidup) this.hentikan(); }); };
  }
  hentikan() { this.henti?.(new Batal()); }

  minta<A extends PerintahVideo['apa']>(p: Extract<PerintahVideo, { apa: A }>, maju?: MajuVideo): Promise<JawabanVideo[A]> {
    this.hentikan();
    if (!this.hidup) return Promise.reject(new Batal());
    return new Promise((ok, no) => {
      const w = new Worker(new URL('./video.worker.ts', import.meta.url), { type: 'module' });
      let siap = false, diam = 0;
      // Dihitung per detak, bukan dari jam, supaya layar yang tertidur tidak dianggap macet.
      const jam = setInterval(() => { if (siap && (diam += DETAK) >= MACET) selesai(() => no(new Error(`Proses berhenti lebih dari ${MACET} detik, jadi dihentikan. Coba lagi, atau pakai browser lain.`))); }, DETAK * 1000);
      const henti = (e: Error) => selesai(() => no(e));
      const selesai = (f: () => void) => {
        clearInterval(jam);
        w.onmessage = w.onerror = w.onmessageerror = null; // menghentikan Worker yang masih memuat bisa memicu galat susulan
        w.terminate();
        if (this.henti === henti) this.henti = null;
        f();
      };
      this.henti = henti;
      w.onmessage = ({ data }) => {
        diam = 0;
        if (data === 'siap') siap = true;
        else if (data.maju) maju?.(...(data.maju as Parameters<MajuVideo>));
        else selesai(() => (data.galat === undefined ? ok(data.hasil) : no(new Error(data.galat || MEMORI))));
      };
      w.onerror = w.onmessageerror = (e: Event) => { e.preventDefault(); henti(new Error(siap ? MEMORI : MUAT)); };
      w.postMessage(p);
    });
  }
}
