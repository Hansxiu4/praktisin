/* Pendeteksi luapan tata letak: isian uji (wajar, panjang realistis, batas maksimum) dan pemeriksaan hasil gambarnya. */
import { calc } from '@/lib/engine/calc';
import type { DocData, ImgOp, Op, RectOp, TextOp } from '@/lib/engine/doc';
import { widths } from '@/lib/engine/fonts';
import { money, num } from '@/lib/engine/format';
import { fresh } from '@/lib/documents/state';
import type { DocDef, DocState, Field } from '@/lib/documents/types';

export type Isian = 'wajar' | 'realistis' | 'maks berspasi' | 'maks tanpa spasi' | 'maks huruf terlebar';
export const ISIAN: Isian[] = ['wajar', 'realistis', 'maks berspasi', 'maks tanpa spasi', 'maks huruf terlebar'];

const TTD = 'data:image/png;base64,VFRE';
const LOGO = { src: 'data:image/png;base64,TE9H', w: 300, h: 150 };
const FOTO = { src: 'data:image/png;base64,Rk9U', w: 300, h: 400 };

/* ---------- Isian ---------- */
const PENDEK: Record<string, string> = {
  biz: 'Toko Maju', bizPic: 'Budi', bizAddr: 'Jl. Melati 5, Palu', bizPhone: '0812-5550-0101', bizEmail: 'halo@maju.id', custCo: 'PT Sinar', cust: 'Ani', custAddr: 'Jl. Mawar 2, Palu', custPhone: '0813-5550-0102', custEmail: 'ani@sinar.id',
  no: '001', name: 'Siti Aminah', pos: 'Kasir', place: 'Palu', signer: 'Budi Santoso', receiver: 'Budi Santoso', role: 'Manajer', s1: 'Budi Santoso', s2: 'Ani Lestari', r1: 'Ketua', r2: 'Pembina', rek: '1234567890', bank: 'Bank Contoh', an: 'Budi Santoso',
  phone: '0812-5550-0101', email: 'siti@email.id', plate: 'DN 1234 AB', title: 'Sertifikat', evTime: '09.00 WITA', skills: 'Kasir, Excel', langs: 'Indonesia', attach: '1 berkas',
};
const PANJANG: Record<string, string> = {
  biz: 'Yayasan Pendidikan dan Pemberdayaan Masyarakat Kepulauan Nusantara Sejahtera', bizPic: 'Prof. Dr. Ir. H. Muhammad Fadhlurrahman Wicaksono, M.Sc.', bizAddr: 'Gedung Graha Mandiri Lantai 12, Jl. Jenderal Sudirman Kav. 45-46, RT 05/RW 03, Karet Semanggi, Setiabudi, Kota Administrasi Jakarta Selatan, DKI Jakarta 12930',
  bizPhone: '+62 812-5550-0142 (WhatsApp)', bizEmail: 'sekretariat.pusat@pemberdayaan-nusantara.example', custCo: 'PT Perkebunan dan Perdagangan Hasil Bumi Sulawesi Tengah Makmur Abadi Tbk', cust: 'Dr. Hj. Siti Nurhaliza Kusumawardhani, S.E., M.M., Ak., CA', custAddr: 'Kompleks Pergudangan Tondo Blok C Nomor 17, Jl. Trans Sulawesi Km. 12, Kelurahan Tondo, Kecamatan Mantikulore, Kota Palu, Sulawesi Tengah 94148', custPhone: '+62 813-5550-0187 ext. 1204', custEmail: 'keuangan.sulteng@hasilbumi-makmurabadi.example',
  no: '0147/SPH-DIR/YPPM-KNS/XII/2027/REV-02', name: 'Dr. Raden Ajeng Kusumaningtyas Prawirodihardjo, S.Kom., M.T.', pos: 'Staf Pengembangan Sistem Informasi dan Teknologi Pelayanan Publik', co: 'PT Perkebunan dan Perdagangan Hasil Bumi Sulawesi Tengah Makmur Abadi Tbk', hr: 'Kepala Divisi Sumber Daya Manusia dan Pengembangan Organisasi', place: 'Kabupaten Kepulauan Siau Tagulandang Biaro',
  signer: 'Prof. Dr. Ir. H. Muhammad Fadhlurrahman Wicaksono, M.Sc.', receiver: 'Prof. Dr. Ir. H. Muhammad Fadhlurrahman Wicaksono, M.Sc.', role: 'Wakil Ketua Bidang Pengembangan Program dan Kemitraan', s1: 'Prof. Dr. Ir. H. Fadhlurrahman Wicaksono, M.Sc.', s2: 'Dr. Hj. Siti Nurhaliza Kusumawardhani, S.E., M.M.', r1: 'Ketua Panitia Pelaksana Kegiatan Tingkat Nasional', r2: 'Kepala Dinas Pendidikan dan Kebudayaan Provinsi',
  sender: 'Muhammad Fadhlurrahman Wicaksono Hadiningrat', driver: 'I Gusti Ngurah Agung Bagus Wirayudha Pratama', cashier: 'Kusumaningtyas Prawirodihardjo', plate: 'DN 1234 ABC / DN 87', rek: '1234 5678 9012 3456 7890', bank: 'Bank Pembangunan Daerah Sulawesi Tengah KCU Palu', an: 'Yayasan Pendidikan dan Pemberdayaan Masyarakat Nusantara', phone: '+62 857-5550-0121 / 0451-555012', email: 'kusumaningtyas.prawirodihardjo@universitas-contoh.example',
  addr: 'Jl. Profesor Mohammad Yamin No. 128, Kelurahan Birobuli Utara, Kecamatan Palu Selatan, Kota Palu 94231', birth: 'Kabupaten Kepulauan Siau Tagulandang Biaro, 30 September 1998', edu: 'S2 Teknik Informatika, Universitas Contoh Nusantara Sulawesi Tengah', link: 'https://portofolio.example/kusumaningtyas-prawirodihardjo/proyek', subject: 'Permohonan Dukungan Pelaksanaan Program Pemberdayaan Masyarakat Kepulauan Tahun Anggaran 2027', attach: '3 (tiga) berkas dan 1 (satu) proposal',
  title: 'Piagam Penghargaan', as: 'Narasumber Utama Bidang Transformasi Digital Pelayanan', to: 'Bapak/Ibu Kepala Dinas Komunikasi, Informatika, Persandian, dan Statistik Provinsi Sulawesi Tengah', evDate: 'Rabu sampai Jumat, 29 September sampai 1 Oktober 2027', evTime: '09.00 sampai 16.30 WITA', evPlace: 'Ruang Rapat Utama Lantai 3, Gedung Pusat Pelatihan Masyarakat Kepulauan', evAgenda: 'Penetapan jadwal, pembagian tugas, dan pengesahan anggaran program semester kedua',
  for: 'Pelunasan pekerjaan pengembangan sistem informasi pelayanan publik terpadu tahap kedua sesuai kontrak nomor 0147/SPK/XII/2027 tanggal 30 September 2027, termasuk pelatihan operator', skills: 'Microsoft Excel, Pembukuan dasar, Pengarsipan digital, Penagihan, Komunikasi pelanggan, Analisis kebutuhan sistem, Manajemen basis data, Penyusunan laporan keuangan, Pelayanan publik', langs: 'Indonesia (ibu), Inggris (profesional), Arab (menengah), Kaili (percakapan)',
  desc: 'dalam pelatihan “Dasar Desain Grafis dan Pemasaran Digital untuk UMKM Kepulauan” yang diselenggarakan selama tiga hari dengan total 24 jam pelajaran, bekerja sama dengan pemerintah kabupaten dan mitra industri.', payTerms: 'Uang muka 50% saat persetujuan, pelunasan 50% setelah pekerjaan selesai dan berita acara serah terima ditandatangani kedua pihak.',
};
const KALIMAT = 'Kegiatan ini melibatkan perwakilan setiap kecamatan dan dilaksanakan sesuai jadwal yang telah disepakati bersama. ';
const KATA = 'PRAWIRA MAHAKAM WIJAYA KUSUMA HADININGRAT MANGKUNEGARA ';
const ulang = (s: string, n: number) => s.repeat(Math.ceil(n / s.length)).slice(0, n);

const teks = (f: Field, j: Isian): string => {
  const max = f.max || 40;
  if (j === 'wajar') return (PENDEK[f.k] || 'Isi singkat').slice(0, max);
  if (j === 'realistis') return (PANJANG[f.k] || ulang(KALIMAT, Math.min(max, 420)).trim()).slice(0, max).trim();
  if (f.k === 'rek' || f.t === 'tel') return ulang(j === 'maks berspasi' ? '0812 3456 7890 ' : '081234567890', max - 1) + '8';
  if (f.t === 'email') return (j === 'maks huruf terlebar' ? ulang('W', max - 11) : ulang('prawira.mahakam_wijaya', max - 11)) + '@contoh.org';
  /* tiap kolom diawali kuncinya agar kolom yang hilang tidak tertutup oleh isi kolom lain */
  const awal = f.k.toUpperCase();
  if (j === 'maks huruf terlebar') return awal + ulang('W', max - awal.length);
  if (f.k === 'skills' || f.k === 'langs') {
    let s = '';
    for (let i = 10; s.length < max; i++) s += `${awal}${i}${j === 'maks berspasi' ? ' MAHAKAM, ' : 'MAHAKAMWIJAYA,'}`;
    return s.slice(0, max - 1) + 'X';
  }
  if (j === 'maks tanpa spasi') return awal + ulang(KATA.replace(/ /g, ''), max - awal.length);
  return (awal + ' ' + ulang(KATA, max)).slice(0, max - 1) + 'X';
};

const angka = (f: Field, j: Isian): number => {
  if (f.t === 'qty') return j === 'wajar' ? 2 : j === 'realistis' ? 1250 : 999999;
  /* 14 digit adalah batas CurrencyInput */
  return j === 'wajar' ? 150000 : j === 'realistis' ? 12345678900 : 99999999999999;
};

/** Keadaan dokumen dengan setiap kolom formulir terisi menurut jenis isian; semua bagian opsional ditampilkan. */
export const isi = (D: DocDef, j: Isian, cur = 'IDR'): DocState => {
  const s = fresh(D.id);
  const nilai = (f: Field): unknown => {
    if (f.t === 'image') return f.sig ? { src: TTD, w: 300, h: 100 } : f.photo ? FOTO : LOGO;
    if (f.t === 'date') return f.k === 'due' ? '2027-12-30' : '2027-09-30';
    if (f.t === 'select') return f.k === 'cur' ? cur : 'Transfer bank';
    if (f.t === 'money' || f.t === 'qty') return angka(f, j);
    if (f.t === 'list') return [0, 1, 2].map(() => Object.fromEntries(f.sub!.map((q) => [q.k, nilai(q)])));
    return teks(f, j);
  };
  for (const c of D.form) for (const f of c.f) if (f.t !== 'sum') s.data[f.k] = nilai(f);
  if (D.form.some((c) => c.f.some((f) => f.t === 'sum')))
    Object.assign(s.data, { discType: 'percent', disc: j === 'wajar' ? 5 : 12.345, taxOn: true, tax: j === 'wajar' ? 11 : 11.555, fee: angka({ t: 'money' } as Field, j),
      /* panjang maksimum di components/editor/SumEditor.tsx */
      taxName: j === 'wajar' ? 'PPN' : j === 'realistis' ? 'Pajak Pertambahan Nilai' : teks({ k: 'taxName', max: 24 } as Field, j), feeName: j === 'wajar' ? 'Ongkir' : j === 'realistis' ? 'Ongkos kirim dan asuransi antarpulau' : teks({ k: 'feeName', max: 40 } as Field, j) });
  for (const k in s.show) s.show[k] = true;
  s.sample = false;
  return s;
};

/* ---------- Pemeriksaan ---------- */
export interface Hasil { W: number; H: number; pages: Op[][] }
export interface Masalah { jenis: 'kertas' | 'margin' | 'tumpuk' | 'tanda tangan' | 'gambar' | 'kotak' | 'hilang' | 'kecil'; ket: string }
interface Kotak { x1: number; x2: number; y1: number; y2: number }

const lebar = (o: TextOp) => { const T = widths(o.f, o.b); let n = 0, k = 0; for (const c of o.s.trimEnd()) { n += T[c] || 0; k++; } return n * o.z + o.ls * Math.max(0, k - 1); };
const kotak = (o: TextOp): Kotak => ({ x1: o.x, x2: o.x + lebar(o), y1: o.y - o.z * 0.75, y2: o.y + o.z * 0.2 });
/** Tinggi irisan dan lebar irisan dua kotak (negatif berarti berjarak). */
const iris = (a: Kotak, b: Kotak) => ({ x: Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1), y: Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1) });

/** Margin kiri dan kanan tempat teks boleh berada. */
const tepi = (D: DocDef, s: DocState): [number, number] => {
  const st = D.tpls.find((t) => t.id === s.tpl)!.st;
  if (D.id === 'kuitansi') { const m = st === 'classic' ? 40 : st === 'modern' ? 56 : 44; return [m, m]; }
  if (D.id === 'cv' && st === 'modern') return [26, 40];
  if (D.id === 'sertifikat') return st === 'modern' ? [212, 36] : [60, 60];
  const m = D.margin || (s.paper === '80' ? 12 : s.paper === 'A5' ? 32 : 46);
  return [m, m];
};

/** Pengecualian yang disengaja, satu per satu. */
const KECUALI = {
  /** Kata "Meterai" memang berada di area tanda tangan: tanda tangan harus melintasi meterai. */
  meterai: (D: DocDef, o: TextOp) => D.id === 'kuitansi' && o.s === 'Meterai',
  /** Nama penandatangan sengaja menyentuh paling banyak 3,5 pt tepi bawah gambar tanda tangan (rancangan prototipe). */
  sentuhNama: 3.5,
  /** Label baris kuitansi pada skala terkecil prototipe (9,5 × 0,76 = 7,22 pt) dipertahankan agar kuitansi yang sudah
      muat tetap identik. */
  labelKuitansi: (D: DocDef, o: TextOp) => D.id === 'kuitansi' && Math.abs(o.z - 7.22) < 0.001,
  /** Struk 80 mm sejak prototipe tidak mencetak email toko dan deskripsi barang (hemat kertas). */
  tidakDicetak: (D: DocDef, s: DocState, k: string) => (D.id === 'nota' && s.paper === '80' && k === 'bizEmail')
    /* Lampiran di lamaran dicetak per berkas, bukan sebagai satu teks; isinya mengalir dan tidak bisa hilang. */
    || (D.id === 'lamaran' && k === 'attach')
    /* Lamaran Minimal sejak prototipe tidak memuat baris Perihal dan tabel data diri: posisi, tempat lahir, dan pendidikan hanya
       dicetak otomatis di Formal. */
    || (D.id === 'lamaran' && s.tpl === 'minimal' && ['pos', 'birth', 'edu'].includes(k)),
};

const padat = (s: string) => s.replace(/\s+/g, '');

export const periksa = (D: DocDef, s: DocState, d: Hasil, lama?: Hasil): Masalah[] => {
  const E: Masalah[] = [];
  const add = (jenis: Masalah['jenis'], ket: string) => E.push({ jenis, ket });
  const [ml, mr] = tepi(D, s);
  const samping = (o: TextOp) => D.id === 'cv' && s.tpl === 'modern' && o.x < 188;
  const potong = (t: string) => (t.length > 48 ? t.slice(0, 45) + '…' : t);
  d.pages.forEach((ops, pi) => {
    const p = `hal. ${pi + 1}: `;
    const T = ops.filter((o): o is TextOp => o.t === 't').map((o) => ({ o, k: kotak(o) }));
    for (const { o, k } of T) {
      if (k.x1 < 0 || k.x2 > d.W || k.y1 < 0 || k.y2 > d.H) add('kertas', `${p}"${potong(o.s)}" keluar dari kertas`);
      else if (k.x1 < ml - 0.6 || k.x2 > d.W - mr + 0.6 || k.y1 < 8 || k.y2 > d.H - 8) add('margin', `${p}"${potong(o.s)}" melewati margin`);
    }
    /* baris nomor halaman hanya untuk kaki dokumen (kolom samping CV Modern berada di sebelahnya) */
    const no = T.find(({ o }) => /^Halaman \d+ dari \d+$/.test(o.s));
    if (no) for (const { o, k } of T) if (o !== no.o && o.y !== no.o.y && k.y2 > no.k.y1 && !samping(o)) add('margin', `${p}"${potong(o.s)}" masuk ke baris nomor halaman`);
    for (let a = 0; a < T.length; a++)
      for (let b = a + 1; b < T.length; b++) {
        const i = iris(T[a].k, T[b].k);
        /* sebaris: harus berjarak minimal 5,5 pt; beda baris: tidak boleh beririsan */
        if (i.y > 0.5 && i.x > (i.y > 4 && ![':', '•'].includes(T[a].o.s) ? -5.5 : 0.5)) add('tumpuk', `${p}"${potong(T[a].o.s)}" menimpa "${potong(T[b].o.s)}"`);
      }
    for (const g of ops.filter((o): o is ImgOp => o.t === 'i')) {
      const sig = g.src === TTD, G = { x1: g.x, x2: g.x + g.w, y1: g.y, y2: g.y + g.h };
      for (const { o, k } of T) {
        const i = iris(k, G);
        if (i.x > 0.5 && i.y > (sig ? KECUALI.sentuhNama : 0.5) && !(sig && KECUALI.meterai(D, o))) add(sig ? 'tanda tangan' : 'gambar', `${p}"${potong(o.s)}" menimpa ${sig ? 'tanda tangan' : 'gambar'}`);
      }
    }
    /* surat jalan ditandatangani tangan: ruang kosong 50 pt di bawah tiap label */
    if (D.id === 'suratjalan')
      for (const l of ['Pengirim', 'Pengemudi', 'Penerima'])
        for (const { k: L } of T.filter(({ o }) => o.s === l && o.b === 400 && o.z === 9.5)) {
          const c = (L.x1 + L.x2) / 2, w = (d.W - ml - mr) / 6 - 6, G = { x1: c - w, x2: c + w, y1: L.y2 + 2, y2: L.y2 + 50 };
          for (const { o, k } of T) {
            const i = iris(k, G);
            if (i.x > 0.5 && i.y > 0.5) add('tanda tangan', `${p}"${potong(o.s)}" menimpa ruang tanda tangan ${l}`);
            /* nama tetap di kolomnya sendiri: di luar itu hampir menempel ke tanda tangan sebelahnya */
            if (k.y1 > G.y2 && k.y1 < G.y2 + 60 && Math.abs((k.x1 + k.x2) / 2 - c) < 2 && k.x2 - k.x1 > 2 * w + 1) add('margin', `${p}"${potong(o.s)}" melewati kolom tanda tangan ${l}`);
          }
        }
    /* teks tidak boleh melintasi tepi kotak berwarna atau bergaris (panel, total, sel tabel, kolom samping) */
    for (const r of ops.filter((o): o is RectOp => o.t === 'r' && o.w > 20 && o.h > 12)) {
      const R = { x1: r.x, x2: r.x + r.w, y1: r.y, y2: r.y + r.h };
      for (const { o, k } of T) {
        const i = iris(k, R);
        if (i.x > 1 && i.y > 1 && (k.x1 < R.x1 - 1 || k.x2 > R.x2 + 1 || k.y1 < R.y1 - 1 || k.y2 > R.y2 + 1)) add('kotak', `${p}"${potong(o.s)}" melintasi tepi kotak`);
      }
    }
  });

  /* Isi tidak boleh hilang: setiap kolom pendek tercetak utuh (boleh terbungkus), nominal utuh dalam satu baris. */
  const semua = d.pages.flat().filter((o): o is TextOp => o.t === 't');
  /* nomor halaman (dan di CV Modern, kolom utama) menyela kalimat yang berlanjut ke halaman berikutnya */
  const teksnya = padat([...semua.filter(samping), ...semua.filter((o) => !samping(o))].filter((o) => !/^Halaman \d+ dari \d+$/.test(o.s)).map((o) => o.s).join('')).toUpperCase();
  for (const f of D.form.flatMap((c) => c.f)) {
    if (!['text', 'area', 'tel', 'email'].includes(f.t) || KECUALI.tidakDicetak(D, s, f.k)) continue;
    for (const v of f.t === 'area' || ['skills', 'langs'].includes(f.k) ? String(s.data[f.k]).split(/[,\n]\s*/) : [String(s.data[f.k])])
      if ((f.max || 0) <= 500 && v.trim() && !teksnya.includes(padat(v).toUpperCase())) add('hilang', `${f.k} tidak tercetak utuh: "${potong(v)}"`);
  }
  const x: DocData = s.data;
  const uang: string[] = x.amount ? [money(x.amount)] : [];
  if (D.form.some((c) => c.f.some((f) => f.t === 'sum'))) {
    const c = calc(x, x.cur || 'IDR');
    uang.push(...[...c.rows, c.sub, c.disc, c.tax, c.fee, c.total, ...(x.items as DocData[]).map((i) => i.price), ...(x.paid ? [x.paid, Math.abs(x.paid - c.total)] : [])].filter(Boolean).map((n) => money(n, x.cur || 'IDR')));
  }
  if (Array.isArray(x.items)) uang.push(...(x.items as DocData[]).map((i) => num(i.qty)));
  for (const u of new Set(uang)) if (!semua.some((o) => o.s.includes(u))) add('hilang', `nominal ${u} terbelah atau hilang`);
  /* Teks di bawah 7,5 pt hanya boleh bila hasil prototipe untuk teks itu memang sudah demikian. */
  const dulu = new Set(lama?.pages.flat().filter((o): o is TextOp => o.t === 't').map((o) => o.z + o.s));
  for (const o of semua) if (o.z < 7.49 && !KECUALI.labelKuitansi(D, o) && !dulu.has(o.z + o.s)) add('kecil', `"${potong(o.s)}" ${o.z} pt`);
  return E;
};
