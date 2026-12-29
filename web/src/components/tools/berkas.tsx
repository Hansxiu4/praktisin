'use client';
/* Bagian bersama tool yang mengolah file: memilih, daftar, progres, dan hasil. File hanya ada di memori: tidak dikirim dan
   tidak disimpan. Nama file selalu tampil sebagai teks biasa. */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { flushSync } from 'react-dom';
import { saveBlob } from '@/lib/export/save';
import { canShareFiles, shareFiles } from '@/lib/export/share';
import { BATAS, masalahFile, terima, type Batas } from '@/lib/tools/gambar/batas';
import type { GalatFile, Pindah } from '@/lib/tools/gambar/jenis';
import { Batal, Pekerja } from '@/lib/tools/gambar/klien';
import { ukuranFile, ukuranPiksel } from '@/lib/tools/gambar/nama';
import type { Gagal, HasilUbah, Info, Jawaban, Perintah, Tujuan } from '@/lib/tools/gambar/proses';
import { ambilBerkas, titipBerkas } from '@/lib/tools/titipan';
import { Wadah, type Berkas } from '@/lib/tools/wadah';
import { Icon } from '../Icon';
import { useToast } from '../Toaster';

/** Worker milik satu halaman tool, diakhiri saat halaman ditinggalkan. */
export function usePekerja() {
  const [pekerja] = useState(() => new Pekerja());
  useEffect(() => pekerja.pakai(), [pekerja]);
  return pekerja;
}

const KOSONG: never[] = [];
/** Daftar file: menambah (dengan batas), memeriksa di Worker, menghapus dengan Urungkan, dan mengurutkan.
    `berubah` dipanggil setiap kali isi atau urutannya berubah, agar hasil lama tidak lagi tampil
    dan pekerjaan yang sedang berjalan dengan daftar lama dihentikan. `periksaSatu` harus tetap antar-render.
    `bersama`: wadah yang hidup lebih lama daripada halamannya. */
export function useBerkas<I = Info>(pekerja: Pekerja, periksaSatu: (p: Pekerja, file: File) => Promise<I>, berubah: () => void, bersama?: Wadah<I>, batas: Batas = BATAS) {
  const toast = useToast();
  const [wadah] = useState(() => bersama ?? new Wadah<I>());
  const daftar = useSyncExternalStore(wadah.dengar, wadah.kini, () => KOSONG as Berkas<I>[]);
  const [pesan, setPesan] = useState('');

  const ubah = useCallback((id: number, x: Partial<Berkas<I>>) => wadah.pasang((D) => D.map((d) => (d.id === id ? { ...d, ...x } : d))), [wadah]);
  const periksa = useCallback((L: Berkas<I>[]) => {
    for (const b of L) periksaSatu(pekerja, b.file).then((info) => ubah(b.id, { info }), (e: Error) => { if (!(e instanceof Batal)) ubah(b.id, { galat: e.message, pindah: (e as GalatFile).pindah }); });
  }, [pekerja, periksaSatu, ubah]);
  useEffect(() => {
    const lepas = wadah.pakai({ periksa, berubah });
    // file yang belum sempat diperiksa saat halaman ini ditinggalkan
    periksa(wadah.isi.filter((b) => !b.info && !b.galat));
    return lepas;
  }, [berubah, periksa, wadah]);

  const tambah = useCallback((files: File[], lain: Partial<Berkas<I>> = {}) => {
    if (!files.length) return;
    const satu = batas.file === 1, r = terima(satu ? [] : wadah.isi, satu ? files.slice(0, 1) : files, batas); // tool satu file: yang baru menggantikan
    const baru = r.masuk.map((file): Berkas<I> => ({ ...lain, id: wadah.nomorBaru(), file, name: file.name, size: file.size, galat: masalahFile(file.size, batas) || undefined }));
    setPesan(satu && files.length > 1 ? `Satu file pada satu waktu. Yang dipakai: ${files[0].name}.` : r.pesan);
    wadah.aktif?.berubah();
    wadah.pasang((L) => (satu ? baru : [...L, ...baru]));
    wadah.aktif?.periksa(baru.filter((b) => !b.galat));
  }, [batas, wadah]);

  /** Kembalikan file yang dihapus ke tempatnya, selama masih muat. */
  const urungkan = (L: Berkas<I>[], di: number) => {
    const { masuk, pesan: m } = terima(wadah.isi, L, batas);
    setPesan(m);
    wadah.aktif?.berubah();
    wadah.pasang((D) => [...D.slice(0, di), ...masuk, ...D.slice(di)]);
    wadah.aktif?.periksa(masuk.filter((b) => !b.info && !b.galat));
  };
  const hapus = (id: number) => {
    const i = wadah.isi.findIndex((b) => b.id === id), b = wadah.isi[i];
    setPesan('');
    wadah.pasang((L) => L.filter((x) => x.id !== id));
    berubah();
    toast(`${b.name.length > 40 ? b.name.slice(0, 38) + '...' : b.name} dihapus.`, 'info', ['Urungkan', () => urungkan([b], i)]);
  };
  const hapusSemua = () => {
    const L = wadah.isi;
    setPesan('');
    wadah.pasang(() => []);
    berubah();
    toast(`${L.length} file dihapus.`, 'info', ['Urungkan', () => urungkan(L, 0)]);
  };
  const susun = (dari: number, ke: number) => {
    if (dari === ke || ke < 0 || ke >= wadah.isi.length) return;
    wadah.pasang((L) => { const M = [...L]; M.splice(ke, 0, ...M.splice(dari, 1)); return M; });
    berubah();
  };

  /** ref kotak tool: ambil file titipan tool lain dan file yang dipilih sebelum JavaScript siap. */
  const kotak = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const i = el.querySelector<HTMLInputElement>('input[type=file]')!;
    tambah([...ambilBerkas(), ...(i.files ?? [])]);
    i.value = '';
  }, [tambah]);

  return { daftar, pesan, tambah, ubah, hapus, hapusSemua, susun, kotak, memeriksa: daftar.some((b) => !b.info && !b.galat) };
}

export interface Maju { n: number; total: number; nama: string }
/** Pemeriksaan dan rincian baris untuk tool gambar. */
export const periksaUntuk = (tujuan: Tujuan) => (p: Pekerja, file: File): Promise<Info> => p.minta({ apa: 'periksa', file, tujuan });
export const rinciGambar = (i: Info) => `, ${ukuranPiksel(i.w, i.h)}`;

/** Satu pekerjaan panjang: progres, Batal, galat, dan hasil. */
/** `total` untuk progres: jumlah file, atau jumlah hasil bila satu file menjadi banyak. */
export function useKerja<A extends 'ubah' | 'pdf' | 'gabung' | 'kompres' | 'ukur' | 'pasfoto' | 'aturPdf' | 'capPdf' | 'kunciPdf' | 'lepasSandi' | 'kecilPdf' | 'buatZip' | 'massal'>(pekerja: Pekerja) {
  const toast = useToast();
  const [maju, setMaju] = useState<Maju | null>(null);
  const [hasil, setHasil] = useState<Jawaban[A] | null>(null);
  const [galat, setGalat] = useState('');
  const utama = useRef<HTMLButtonElement>(null);
  const [kembali, setKembali] = useState(0);
  const jalan = useRef(false);
  useEffect(() => { if (kembali) utama.current?.focus(); }, [kembali]);

  const jalankan = async (p: Extract<Perintah, { apa: A }>, total = (p as { files: unknown[] }).files.length) => {
    jalan.current = true;
    setGalat('');
    setHasil(null);
    setMaju({ n: 0, total, nama: '' });
    try {
      setHasil(await pekerja.minta<A>(p, (n, total, nama) => setMaju({ n, total, nama })));
    } catch (e) {
      if (e instanceof Batal) toast('Dibatalkan. Tidak ada hasil yang disimpan.', 'info');
      else setGalat((e as Error).message);
      setKembali((n) => n + 1);
    }
    jalan.current = false;
    setMaju(null);
  };
  const bersihkan = useCallback(() => {
    if (jalan.current) pekerja.hentikan();
    setHasil(null);
    setGalat('');
  }, [pekerja]);
  return { maju, hasil, galat, utama, jalankan, batal: () => pekerja.hentikan(), bersihkan };
}

/** `satu`: tool yang hanya menerima satu file; file berikutnya menggantikannya. */
export function FileDrop({ id, satu, accept, jenis, sibuk, ada, batas = 'Maksimal 20 file, 25 MB per file, 100 MB total, dan 50 MP per gambar.', onFile }: { id: string; satu?: boolean; accept: string; jenis: string; sibuk: boolean; ada: boolean; batas?: string; onFile: (L: File[]) => void }) {
  const [seret, setSeret] = useState(false);
  useEffect(() => {
    /* File yang dijatuhkan di mana pun pada halaman ditangkap, supaya browser tidak membukanya dan meninggalkan halaman. */
    const file = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    const atas = (e: DragEvent) => { if (file(e)) { e.preventDefault(); setSeret(!sibuk); } };
    const keluar = (e: DragEvent) => { if (!e.relatedTarget) setSeret(false); };
    const jatuh = (e: DragEvent) => {
      if (!file(e)) return;
      e.preventDefault();
      setSeret(false);
      if (!sibuk) onFile([...e.dataTransfer!.files]);
    };
    window.addEventListener('dragover', atas);
    window.addEventListener('dragleave', keluar);
    window.addEventListener('drop', jatuh);
    return () => { window.removeEventListener('dragover', atas); window.removeEventListener('dragleave', keluar); window.removeEventListener('drop', jatuh); };
  }, [onFile, sibuk]);
  return (
    <div className={seret ? 'bk-z bk-drag' : 'bk-z'}>
      <input type="file" id={id} multiple={!satu} accept={accept} disabled={sibuk} aria-describedby={`${id}-info`} onChange={(e) => { onFile([...(e.target.files ?? [])]); e.target.value = ''; }} />
      <label key={String(ada)} className={ada ? 'btn out' : 'btn pri'} htmlFor={id}><Icon name={ada && !satu ? 'plus' : 'upload'} /> {ada ? (satu ? `Ganti ${jenis}` : 'Tambah File') : `Pilih File ${jenis}`}</label>
      <p className="bk-s">atau seret filenya ke halaman ini</p>
      <p id={`${id}-info`}>{batas}</p>
    </div>
  );
}

interface PropDaftar<I> {
  daftar: Berkas<I>[]; sibuk: boolean;
  /** ukuran gambar atau jumlah halaman */
  rinci: (info: I) => string;
  /** keterangan tambahan per file, mis. file yang seharusnya di tool lain; file itu belum siap */
  ket?: (b: Berkas<I>) => string;
  /** false bila file yang sudah diperiksa masih perlu dilengkapi pengguna */
  siap?: (b: Berkas<I>) => boolean;
  /** isian di bawah baris file, mis. pilihan halaman */
  isian?: (b: Berkas<I>) => React.ReactNode;
  onHapus: (id: number) => void; onHapusSemua: () => void;
  /** bila diisi, urutan bisa diubah dengan seret serta tombol Naik dan Turun */
  onSusun?: (dari: number, ke: number) => void;
}
export function FileList<I extends { catatan: string[] }>({ daftar, sibuk, rinci, ket, siap = () => true, isian, onHapus, onHapusSemua, onSusun }: PropDaftar<I>) {
  const ul = useRef<HTMLUListElement>(null);
  const [bawa, setBawa] = useState<number | null>(null), [tuju, setTuju] = useState<number | null>(null);
  const [ucap, setUcap] = useState('');
  const pilihFile = () => ul.current?.closest('.tb')?.querySelector<HTMLElement>('input[type=file]');
  const hapus = (i: number) => {
    const input = pilihFile();
    flushSync(() => onHapus(daftar[i].id));
    const li = ul.current?.children[Math.min(i, daftar.length - 2)];
    (li?.querySelector<HTMLElement>('.bk-d') ?? input)?.focus();
  };
  const geser = (e: React.MouseEvent<HTMLButtonElement>, i: number, ke: number) => {
    const b = e.currentTarget;
    if (ke < 0 || ke >= daftar.length || sibuk) return;
    flushSync(() => { onSusun!(i, ke); setUcap(`${daftar[i].name} sekarang di urutan ${ke + 1} dari ${daftar.length}.`); });
    b.focus(); // baris yang dipindah di DOM kehilangan fokus
  };
  return (
    <div>
      <div className="bk-h">
        <h2>{daftar.length} file</h2>
        <button type="button" disabled={sibuk} onClick={() => { const i = pilihFile(); flushSync(onHapusSemua); i?.focus(); }}>Hapus semua</button>
      </div>
      <ul className="bk-l" ref={ul}>
        {daftar.map((b, i) => (
          <li
            key={b.id} draggable={(!!onSusun && !sibuk && daftar.length > 1) || undefined}
            className={[bawa === i && 'bk-bawa', tuju === i && bawa !== i && 'bk-tuju'].filter(Boolean).join(' ') || undefined}
            onDragStart={(e) => { setBawa(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', b.name); }}
            onDragOver={(e) => { if (bawa !== null) { e.preventDefault(); if (tuju !== i) setTuju(i); } }}
            onDrop={(e) => { if (bawa !== null) { e.preventDefault(); onSusun!(bawa, i); } }}
            onDragEnd={() => { setBawa(null); setTuju(null); }}
          >
            <div>
              <b><bdi>{b.name}</bdi></b>
              <small>{ukuranFile(b.size)}{b.info ? rinci(b.info) : ''}{b.galat ? '' : b.info ? (ket?.(b) || !siap(b) ? '' : ', siap') : ', memeriksa...'}</small>
              {b.info?.catatan.map((c) => <span key={c} className="bk-n">{c}</span>)}
              {b.galat || ket?.(b) ? <small className={b.galat ? 'bad' : 'bk-n'}>{b.galat || ket!(b)}</small> : null}
            </div>
            <div className="bk-x">
              {onSusun && daftar.length > 1 ? (
                <>
                  <button type="button" aria-disabled={!i || sibuk} aria-label={`Naik: ${b.name}`} title="Naik" onClick={(e) => geser(e, i, i - 1)}><Icon name="arrow-up" /></button>
                  <button type="button" className="bk-t" aria-disabled={i === daftar.length - 1 || sibuk} aria-label={`Turun: ${b.name}`} title="Turun" onClick={(e) => geser(e, i, i + 1)}><Icon name="arrow-up" /></button>
                </>
              ) : null}
              <button type="button" className="bk-d" disabled={sibuk} aria-label={`Hapus ${b.name}`} title="Hapus" onClick={() => hapus(i)}><Icon name="trash-2" /></button>
            </div>
            {isian?.(b)}
          </li>
        ))}
      </ul>
      <p className="sr" aria-live="polite">{ucap}</p>
    </div>
  );
}

const TOOL: Record<Pindah, [nama: string, tujuan: string, jenis: string]> = { heic: ['HEIC ke JPG', '/tools/heic-ke-jpg/', 'foto HEIC'], dng: ['DNG ke JPG', '/tools/dng-ke-jpg/', 'foto DNG'] };
/** Ajakan membuka file yang ditolak di tool yang tepat. Filenya dibawa lewat memori, jadi tidak perlu dipilih ulang. */
export function PindahTool({ daftar, sibuk }: { daftar: Berkas<unknown>[]; sibuk: boolean }) {
  const router = useRouter();
  return Object.entries(TOOL).map(([jenis, [nama, tujuan, apa]]) => {
    const L = daftar.filter((b) => b.pindah === jenis);
    return L.length ? (
      <div key={jenis} className="wa-g">
        <p>Ada {L.length} {apa} di daftar. Ubah dulu di {nama}; filenya ikut dibawa, jadi tidak perlu dipilih ulang.</p>
        <button type="button" className="btn out" disabled={sibuk} onClick={() => { titipBerkas(L.map((b) => b.file)); router.push(tujuan); }}>Buka di {nama} <Icon name="arrow-right" /></button>
      </div>
    ) : null;
  });
}

export function Progress({ maju: { n, total, nama }, satuan = 'file', onBatal }: { maju: Maju; satuan?: string; onBatal: () => void }) {
  const batal = useRef<HTMLButtonElement>(null);
  useEffect(() => { batal.current?.focus(); }, []);
  // diumumkan tiap sekitar seperempat pekerjaan, bukan tiap file
  const langkah = Math.floor(4 * n / total), ucap = Math.ceil(langkah * total / 4);
  return (
    <div className="bk-p">
      <p aria-hidden="true"><b>{n} dari {total}</b> {nama ? <bdi>{nama}</bdi> : n === total ? 'Menyelesaikan...' : 'Menyiapkan...'}</p>
      <progress max={total} value={n} aria-label="Progres" />
      <button ref={batal} type="button" className="btn out" onClick={onBatal}><Icon name="x" /> Batal</button>
      <p className="sr" role="status">Memproses, {ucap} dari {total} {satuan} selesai.</p>
    </div>
  );
}

/** Panel hasil. Fokus pindah ke judulnya saat muncul, sehingga pembaca layar langsung membacakannya. */
export function ResultPanel({ judul, gagal, children }: { judul: string; gagal: Gagal[]; children?: React.ReactNode }) {
  const h = useRef<HTMLHeadingElement>(null);
  useEffect(() => { h.current?.focus(); }, []);
  return (
    <section className="bk-r" aria-labelledby="h-hasil">
      <h2 id="h-hasil" ref={h} tabIndex={-1}>{judul}</h2>
      {gagal.map((g, i) => <p key={i} className="bk-e"><Icon name="circle-alert" /><span><b><bdi>{g.nama}</bdi></b> tidak ikut. {g.pesan}</span></p>)}
      {children}
    </section>
  );
}

/** Daftar gambar jadi: unduh satu per satu, atau semuanya dalam ZIP. */
interface PropHasil<T extends HasilUbah> {
  pekerja: Pekerja; hasil: T[]; gagal: Gagal[];
  ke?: 'jpg' | 'png';
  /** pengganti judul dan nama ZIP bawaan, yang memakai `ke` */
  judul?: string; zipNama?: string;
  ket?: (h: T) => string;
  /** tambahan di keterangan satu gambar, dan di bawah barisnya */
  isi?: (h: T, i: number) => React.ReactNode; bawah?: (h: T, i: number) => React.ReactNode;
  children?: React.ReactNode;
}
export function HasilGambar<T extends HasilUbah>({ pekerja, hasil, gagal, ke = 'jpg', judul, zipNama, ket, isi, bawah, children }: PropHasil<T>) {
  const toast = useToast();
  const [mengemas, setMengemas] = useState(false);
  const zip = async () => {
    setMengemas(true);
    try {
      saveBlob(zipNama ?? `gambar-${ke}.zip`, await pekerja.minta({ apa: 'zip', files: hasil.map(({ nama, blob }) => ({ nama, blob })) }));
      toast('ZIP diunduh.');
    } catch {
      toast('ZIP gagal dibuat. Unduh gambarnya satu per satu.', 'err');
    }
    setMengemas(false);
  };
  return (
    <ResultPanel judul={judul ?? (hasil.length ? `${hasil.length} ${ke.toUpperCase()} siap diunduh` : 'Tidak ada gambar yang berhasil diubah')} gagal={gagal}>
      {hasil.length > 1 ? <div className="tb-act"><button type="button" className="btn pri" disabled={mengemas} aria-busy={mengemas} onClick={() => void zip()}><Icon name="download" /> Unduh Semua (ZIP)</button></div> : null}
      <ul className="bk-l">
        {hasil.map((h, i) => (
          <li key={h.nama}>
            <div>
              <b><bdi>{h.nama}</bdi></b>
              <small>{ukuranFile(h.sebelum)} menjadi {ukuranFile(h.blob.size)}, {ukuranPiksel(h.w, h.h)}</small>
              {[h.catatan, ket?.(h)].map((s) => (s ? <small key={s} className="bk-n">{s}</small> : null))}
              {isi?.(h, i)}
            </div>
            <button type="button" className={hasil.length > 1 ? 'btn out' : 'btn pri'} aria-label={`Unduh ${h.nama}`} onClick={() => saveBlob(h.nama, h.blob)}><Icon name="download" /> Unduh</button>
            {bawah?.(h, i)}
          </li>
        ))}
      </ul>
      {children}
    </ResultPanel>
  );
}

/** PDF jadi: unduh atau bagikan. */
export function HasilPdf({ hasil: H, nama }: { hasil: Jawaban['pdf']; nama: string }) {
  const toast = useToast();
  const pdf = H.blob ? new File([H.blob], nama, { type: 'application/pdf' }) : null;
  const bagikan = async () => {
    const r = await shareFiles([pdf!], pdf!.name);
    if (r === 'gesture') toast('PDF sudah siap. Tekan Bagikan sekali lagi.', 'info');
    if (r === 'fail') toast('Tidak bisa membagikan dari perangkat ini. Unduh PDF saja.', 'err');
  };
  return (
    <ResultPanel judul={pdf ? 'PDF siap' : 'Tidak ada gambar yang berhasil dimasukkan'} gagal={H.gagal}>
      {pdf ? (
        <>
          <p><b><bdi>{pdf.name}</bdi></b><br />{H.halaman} halaman, {ukuranFile(pdf.size)}</p>
          <div className="tb-act">
            <button type="button" className="btn pri" onClick={() => { saveBlob(pdf.name, pdf); toast('PDF diunduh.'); }}><Icon name="download" /> Unduh PDF</button>
            {canShareFiles([pdf]) ? <button type="button" className="btn out" onClick={() => void bagikan()}><Icon name="share-2" /> Bagikan</button> : null}
          </div>
        </>
      ) : null}
    </ResultPanel>
  );
}

/** Galat yang menghentikan semuanya, mis. memori habis. Daftar file tetap ada. */
export const Galat = ({ children }: { children: string }) => (children ? <p className="bk-e" role="alert"><Icon name="circle-alert" /><span>{children}</span></p> : null);
