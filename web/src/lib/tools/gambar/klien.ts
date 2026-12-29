/* Penghubung halaman dengan Worker gambar. Worker dibuat saat pertama dibutuhkan. `hentikan` mengakhirinya, sehingga
   pekerjaan berhenti seketika tanpa hasil sebagian; perintah berikutnya memakai Worker baru. */
import { GalatFile } from './jenis';
import type { Jawaban, Maju, Perintah } from './proses';

export class Batal extends Error {}
export const MEMORI = 'Perangkat kehabisan memori. Kurangi jumlah file.';
const GAGAL_MUAT = 'Alat ini gagal dimuat. Periksa koneksi internetmu, lalu coba lagi.';

type Tunggu = { p: Perintah; ok: (v: never) => void; no: (e: Error) => void; maju?: Maju };

/** Gabung PDF dihentikan bila tidak ada kabar selama ini: PDF yang rusak bisa membuat pembacanya berputar tanpa akhir. */
const MACET = 60, DETAK = 5;
const dijaga = (p: Perintah) => /^(gabung|periksaGabung|periksaPdf|aturPdf|capPdf|kunciPdf|lepasSandi|kecilPdf)$/.test(p.apa);

export class Pekerja {
  private w: Worker | null = null;
  private siap = false;
  private n = 0;
  private antre = new Map<number, Tunggu>();
  /** berubah setiap kali dihentikan; pekerjaan cadangan di halaman memeriksanya di antara file */
  private giliran = 0;
  private rantai: Promise<unknown> = Promise.resolve();
  private hidup = true;
  /** penjaga proses macet: jumlah detak tanpa kabar, dan file yang sedang dikerjakan */
  private jam?: ReturnType<typeof setInterval>;
  private diam = 0;
  private sedang = '';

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
      this.antre.set(id, { p, ok, no, maju });
      (this.w ??= this.buat()).postMessage({ id, p });
      this.jaga();
    });
  }

  /** Dihitung per detak, bukan dari jam, supaya layar yang tertidur tidak dianggap macet. */
  private jaga() {
    if (this.jam || ![...this.antre.values()].some((t) => dijaga(t.p))) return;
    this.diam = 0;
    this.jam = setInterval(() => {
      const [id, t] = this.antre.entries().next().value!;
      if (!dijaga(t.p) || (this.diam += DETAK) < MACET) return;
      // Worker mengerjakan satu per satu, jadi yang macet selalu yang terdepan. Sisanya dilanjutkan di Worker baru.
      const nama = t.p.apa === 'periksaGabung' || t.p.apa === 'periksaPdf' ? t.p.file.name : this.sedang, sisa = [...this.antre].filter(([i]) => i !== id);
      this.antre.clear();
      this.hentikan();
      t.no(new Error(`${nama ? `${nama} membuat proses macet` : 'Proses macet'} lebih dari ${MACET} detik, jadi dihentikan. ${nama ? 'Hapus file itu, atau cetak ulang ke PDF lalu pilih hasilnya.' : 'Coba lagi dengan lebih sedikit file.'}`));
      if (!sisa.length) return;
      this.w = this.buat();
      for (const [i, x] of sisa) { this.antre.set(i, x); this.w.postMessage({ id: i, p: x.p }); }
      this.jaga();
    }, DETAK * 1000);
  }
  private lepasJaga() { clearInterval(this.jam); this.jam = undefined; this.sedang = ''; }

  hentikan(e: Error = new Batal()) {
    this.w?.terminate();
    this.w = null;
    this.siap = false;
    this.giliran++;
    this.lepasJaga();
    const L = [...this.antre.values()];
    this.antre.clear();
    for (const t of L) t.no(e);
  }

  private buat() {
    const w = new Worker(new URL('./gambar.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e) => {
      if (e.data === 'siap') { this.siap = true; return; }
      const { id, maju, galat, pindah, hasil } = e.data, t = this.antre.get(id);
      if (!t) return;
      this.diam = 0;
      if (maju) this.sedang = maju[2]; // kosong saat menyusun file akhir: tidak ada satu file yang bisa disalahkan
      if (maju) { t.maju?.(...(maju as Parameters<Maju>)); return; }
      this.antre.delete(id);
      if (!this.antre.size) this.lepasJaga();
      if (t.p.apa !== 'periksa' && !this.antre.size) this.hentikan(); // lepaskan memori pekerjaan besar, termasuk membaca PDF
      if (galat === undefined) t.ok(hasil as never);
      else t.no(galat ? new GalatFile(galat, pindah) : new Error(MEMORI));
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
