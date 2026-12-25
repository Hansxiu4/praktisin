'use client';
/* Bagian bersama tool yang mengolah file: memilih, daftar, progres, dan hasil. File hanya ada di memori: tidak dikirim dan
   tidak disimpan. Nama file selalu tampil sebagai teks biasa. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { masalahFile, terima } from '@/lib/tools/gambar/batas';
import { Batal, Pekerja } from '@/lib/tools/gambar/klien';
import { ukuranFile, ukuranPiksel } from '@/lib/tools/gambar/nama';
import type { Gagal, Info, Jawaban, Perintah, Tujuan } from '@/lib/tools/gambar/proses';
import { ambilBerkas } from '@/lib/tools/titipan';
import { Icon } from '../Icon';
import { useToast } from '../Toaster';

export interface Berkas {
  id: number; file: File; name: string; size: number;
  /** terisi setelah file diperiksa */
  info?: Info;
  galat?: string;
}

/** Worker milik satu halaman tool, diakhiri saat halaman ditinggalkan. */
export function usePekerja() {
  const [pekerja] = useState(() => new Pekerja());
  useEffect(() => pekerja.pakai(), [pekerja]);
  return pekerja;
}

/** Daftar file: menambah (dengan batas), memeriksa di Worker, menghapus dengan Urungkan, dan mengurutkan.
    `berubah` dipanggil setiap kali isi atau urutannya berubah, agar hasil lama tidak lagi tampil
    dan pekerjaan yang sedang berjalan dengan daftar lama dihentikan. */
export function useBerkas(pekerja: Pekerja, tujuan: Tujuan, berubah: () => void) {
  const toast = useToast();
  const [daftar, setDaftar] = useState<Berkas[]>([]);
  const [pesan, setPesan] = useState('');
  const kini = useRef<Berkas[]>([]), nomor = useRef(0);

  const pasang = useCallback((f: (L: Berkas[]) => Berkas[]) => { kini.current = f(kini.current); setDaftar(kini.current); }, []);
  const periksa = useCallback((L: Berkas[]) => {
    for (const b of L) {
      const isi = (x: Partial<Berkas>) => pasang((D) => D.map((d) => (d.id === b.id ? { ...d, ...x } : d)));
      pekerja.minta({ apa: 'periksa', file: b.file, tujuan }).then((info) => isi({ info }), (e: Error) => { if (!(e instanceof Batal)) isi({ galat: e.message }); });
    }
  }, [pasang, pekerja, tujuan]);
  const tambah = useCallback((files: File[]) => {
    if (!files.length) return;
    const r = terima(kini.current, files);
    const baru = r.masuk.map((file): Berkas => ({ id: ++nomor.current, file, name: file.name, size: file.size, galat: masalahFile(file.size) || undefined }));
    setPesan(r.pesan);
    berubah();
    pasang((L) => [...L, ...baru]);
    periksa(baru.filter((b) => !b.galat));
  }, [berubah, pasang, periksa]);

  /** Kembalikan file yang dihapus ke tempatnya, selama masih muat. */
  const urungkan = (L: Berkas[], di: number) => {
    const { masuk, pesan: m } = terima(kini.current, L);
    setPesan(m);
    berubah();
    pasang((D) => [...D.slice(0, di), ...masuk, ...D.slice(di)]);
    periksa(masuk.filter((b) => !b.info && !b.galat));
  };
  const hapus = (id: number) => {
    const i = kini.current.findIndex((b) => b.id === id), b = kini.current[i];
    setPesan('');
    pasang((L) => L.filter((x) => x.id !== id));
    berubah();
    toast(`${b.name.length > 40 ? b.name.slice(0, 38) + '...' : b.name} dihapus.`, 'info', ['Urungkan', () => urungkan([b], i)]);
  };
  const hapusSemua = () => {
    const L = kini.current;
    setPesan('');
    pasang(() => []);
    berubah();
    toast(`${L.length} file dihapus.`, 'info', ['Urungkan', () => urungkan(L, 0)]);
  };
  const susun = (dari: number, ke: number) => {
    if (dari === ke || ke < 0 || ke >= kini.current.length) return;
    pasang((L) => { const M = [...L]; M.splice(ke, 0, ...M.splice(dari, 1)); return M; });
    berubah();
  };

  /** ref kotak tool: ambil file titipan tool lain dan file yang dipilih sebelum JavaScript siap. */
  const kotak = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const i = el.querySelector<HTMLInputElement>('input[type=file]')!;
    tambah([...ambilBerkas(), ...(i.files ?? [])]);
    i.value = '';
  }, [tambah]);

  return { daftar, pesan, tambah, hapus, hapusSemua, susun, kotak, memeriksa: daftar.some((b) => !b.info && !b.galat) };
}

export interface Maju { n: number; total: number; nama: string }
/** Satu pekerjaan panjang: progres, Batal, galat, dan hasil. */
export function useKerja<A extends 'ubah' | 'pdf'>(pekerja: Pekerja) {
  const toast = useToast();
  const [maju, setMaju] = useState<Maju | null>(null);
  const [hasil, setHasil] = useState<Jawaban[A] | null>(null);
  const [galat, setGalat] = useState('');
  const utama = useRef<HTMLButtonElement>(null);
  const [kembali, setKembali] = useState(0);
  const jalan = useRef(false);
  useEffect(() => { if (kembali) utama.current?.focus(); }, [kembali]);

  const jalankan = async (p: Extract<Perintah, { apa: A }>) => {
    jalan.current = true;
    setGalat('');
    setHasil(null);
    setMaju({ n: 0, total: (p as { files: unknown[] }).files.length, nama: '' });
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

export function FileDrop({ id, accept, jenis, sibuk, ada, onFile }: { id: string; accept: string; jenis: string; sibuk: boolean; ada: boolean; onFile: (L: File[]) => void }) {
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
      <input type="file" id={id} multiple accept={accept} disabled={sibuk} aria-describedby={`${id}-info`} onChange={(e) => { onFile([...(e.target.files ?? [])]); e.target.value = ''; }} />
      <label key={String(ada)} className={ada ? 'btn out' : 'btn pri'} htmlFor={id}><Icon name={ada ? 'plus' : 'upload'} /> {ada ? 'Tambah File' : `Pilih File ${jenis}`}</label>
      <p className="bk-s">atau seret filenya ke halaman ini</p>
      <p id={`${id}-info`}>Maksimal 20 file, 25 MB per file, 100 MB total, dan 50 MP per gambar.</p>
    </div>
  );
}

interface PropDaftar {
  daftar: Berkas[]; sibuk: boolean;
  /** keterangan tambahan per file, mis. file yang seharusnya di tool lain */
  ket?: (b: Berkas) => string;
  onHapus: (id: number) => void; onHapusSemua: () => void;
  /** bila diisi, urutan bisa diubah dengan seret serta tombol Naik dan Turun */
  onSusun?: (dari: number, ke: number) => void;
}
export function FileList({ daftar, sibuk, ket, onHapus, onHapusSemua, onSusun }: PropDaftar) {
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
              <small>{ukuranFile(b.size)}{b.info ? `, ${ukuranPiksel(b.info.w, b.info.h)}` : ''}{b.galat ? '' : b.info ? (ket?.(b) ? '' : ', siap') : ', memeriksa...'}</small>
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
          </li>
        ))}
      </ul>
      <p className="sr" aria-live="polite">{ucap}</p>
    </div>
  );
}

export function Progress({ maju: { n, total, nama }, onBatal }: { maju: Maju; onBatal: () => void }) {
  const batal = useRef<HTMLButtonElement>(null);
  useEffect(() => { batal.current?.focus(); }, []);
  // diumumkan tiap sekitar seperempat pekerjaan, bukan tiap file
  const langkah = Math.floor(4 * n / total), ucap = Math.ceil(langkah * total / 4);
  return (
    <div className="bk-p">
      <p aria-hidden="true"><b>{n} dari {total}</b> {nama ? <bdi>{nama}</bdi> : n === total ? 'Menyelesaikan...' : 'Menyiapkan...'}</p>
      <progress max={total} value={n} aria-label="Progres" />
      <button ref={batal} type="button" className="btn out" onClick={onBatal}><Icon name="x" /> Batal</button>
      <p className="sr" role="status">Memproses, {ucap} dari {total} file selesai.</p>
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

/** Galat yang menghentikan semuanya, mis. memori habis. Daftar file tetap ada. */
export const Galat = ({ children }: { children: string }) => (children ? <p className="bk-e" role="alert"><Icon name="circle-alert" /><span>{children}</span></p> : null);
