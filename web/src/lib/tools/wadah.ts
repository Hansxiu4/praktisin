/* Daftar file sebuah tool, di luar React. Tool gambar memakai satu wadah per halaman; Gabung PDF memakai satu wadah untuk
   selama tab terbuka, sehingga daftarnya tetap ada saat pengguna membuat dokumen lain. Hanya di memori: tidak lewat URL atau
   penyimpanan browser, dan kosong lagi saat halaman dimuat ulang. */
import type { InfoPdf } from './gabung/pdf';
import type { Pindah } from './gambar/jenis';
import type { Info } from './gambar/proses';

export interface Berkas<I = Info> {
  id: number; file: File; name: string; size: number;
  /** terisi setelah file diperiksa */
  info?: I;
  galat?: string;
  /** file ini bisa dibuka di tool lain */
  pindah?: Pindah;
  /** Gabung PDF: pilihan halaman seperti yang diketik */
  rentang?: string;
  /** Gabung PDF: dokumen Praktisin yang masih memuat data contoh */
  contoh?: boolean;
  /** Gabung PDF: sidik isi dokumen Praktisin, supaya dokumen yang sama tidak masuk dua kali */
  sidik?: string;
}

export class Wadah<I = Info> {
  isi: Berkas<I>[] = [];
  private nomor = 0;
  /** milik halaman yang sedang tampil; kosong bila tool-nya tidak terbuka */
  aktif: { periksa: (L: Berkas<I>[]) => void; berubah: () => void } | null = null;
  /** Untuk useEffect: selama halaman tool terpasang. */
  pakai(ini: NonNullable<Wadah<I>['aktif']>) { this.aktif = ini; return () => { if (this.aktif === ini) this.aktif = null; }; }
  nomorBaru = () => ++this.nomor;
  private pendengar = new Set<() => void>();
  dengar = (f: () => void) => { this.pendengar.add(f); return () => { this.pendengar.delete(f); }; };
  kini = () => this.isi;
  pasang(f: (L: Berkas<I>[]) => Berkas<I>[]) { this.isi = f(this.isi); for (const p of this.pendengar) p(); }
}

export const wadahGabung = new Wadah<Info | InfoPdf>();
