/* Penghubung halaman dengan Worker gambar. Worker dibuat saat pertama dibutuhkan. `hentikan` mengakhirinya, sehingga
   pekerjaan berhenti seketika tanpa hasil sebagian; perintah berikutnya memakai Worker baru. */
import { GalatFile } from './jenis';
import type { Jawaban, Maju, Perintah } from './proses';

export class Batal extends Error {}
export const MEMORI = 'Perangkat kehabisan memori. Kurangi jumlah file.';
const GAGAL_MUAT = 'Alat ini gagal dimuat. Periksa koneksi internetmu, lalu coba lagi.';

type Tunggu = { ok: (v: never) => void; no: (e: Error) => void; maju?: Maju; berat: boolean };

export class Pekerja {
  private w: Worker | null = null;
  private siap = false;
  private n = 0;
  private antre = new Map<number, Tunggu>();
  /** berubah setiap kali dihentikan; pekerjaan cadangan di halaman memeriksanya di antara file */
  private giliran = 0;
  private rantai: Promise<unknown> = Promise.resolve();
  private hidup = true;

  /** Untuk useEffect: selama halaman tool terpasang. Sesudahnya semua perintah ditolak, mis. Urungkan dari toast yang masih
      tampil di halaman lain. Ditunda satu giliran karena mode ketat React melepas lalu memasang lagi seketika. */
  pakai() {
    this.hidup = true;
    return () => {
      this.hidup = false;
      setTimeout(() => { if (!this.hidup) this.hentikan(); });
    };
  }

  minta<A extends Perintah['apa']>(p: Extract<Perintah, { apa: A }>, maju?: Maju): Promise<Jawaban[A]> {
    if (!this.hidup) return Promise.reject(new Batal());
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return this.diHalaman(p, maju) as Promise<Jawaban[A]>;
    return new Promise<Jawaban[A]>((ok, no) => {
      const id = ++this.n;
      this.antre.set(id, { ok, no, maju, berat: p.apa !== 'periksa' });
      (this.w ??= this.buat()).postMessage({ id, p });
    });
  }

  hentikan(e: Error = new Batal()) {
    this.w?.terminate();
    this.w = null;
    this.siap = false;
    this.giliran++;
    const L = [...this.antre.values()];
    this.antre.clear();
    for (const t of L) t.no(e);
  }

  private buat() {
    const w = new Worker(new URL('./gambar.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e) => {
      if (e.data === 'siap') { this.siap = true; return; }
      const { id, maju, galat, hasil } = e.data, t = this.antre.get(id);
      if (!t) return;
      if (maju) { t.maju?.(...(maju as Parameters<Maju>)); return; }
      this.antre.delete(id);
      if (t.berat && !this.antre.size) this.hentikan(); // lepaskan memori pekerjaan besar
      if (galat === undefined) t.ok(hasil as never);
      else t.no(galat ? new GalatFile(galat) : new Error(MEMORI));
    };
    const mati = (e: Event) => { e.preventDefault(); this.hentikan(new Error(this.siap ? MEMORI : GAGAL_MUAT)); };
    w.onerror = mati;
    w.onmessageerror = mati;
    return w;
  }

  /** Cadangan tanpa Worker: proses yang sama di halaman, dengan jeda di antara file agar layar dan tombol Batal hidup. */
  private diHalaman(p: Perintah, maju?: Maju): Promise<unknown> {
    const g = this.giliran, cek = () => { if (g !== this.giliran) throw new Batal(); };
    const jalan = async () => {
      cek();
      const { kerjakan } = await import('./proses').catch(() => { throw new Error(GAGAL_MUAT); });
      await new Promise((r) => setTimeout(r));
      try {
        const h = await kerjakan(p, (...a) => { cek(); maju?.(...a); });
        cek();
        return h;
      } catch (e) {
        throw e instanceof GalatFile || e instanceof Batal ? e : new Error(MEMORI);
      }
    };
    const h = this.rantai.then(jalan);
    this.rantai = h.catch(() => {});
    return h;
  }
}
