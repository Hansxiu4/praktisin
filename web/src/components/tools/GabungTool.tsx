'use client';
/* Gabung PDF: urutan file, pilihan halaman, dan sandi per baris. Penggabungannya di lib/tools/gabung/pdf.ts lewat Worker.
   Daftarnya hidup di memori selama tab terbuka (lib/tools/wadah.ts), supaya pengguna bisa membuat dokumen lain lalu kembali. */
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { saveBlob } from '@/lib/export/save';
import { canShareFiles, shareFiles } from '@/lib/export/share';
import { bacaRentang } from '@/lib/tools/gabung/halaman';
import { NAMA_AWAL, namaGabungan } from '@/lib/tools/gabung/nama';
import type { InfoPdf } from '@/lib/tools/gabung/pdf';
import { sidikPdf } from '@/lib/tools/gabung/sidik';
import { BATAS_GABUNG } from '@/lib/tools/gambar/batas';
import { Batal, type Pekerja } from '@/lib/tools/gambar/klien';
import { ukuranFile } from '@/lib/tools/gambar/nama';
import type { Info } from '@/lib/tools/gambar/proses';
import { ambilPdf } from '@/lib/tools/titipan';
import { wadahGabung, type Berkas } from '@/lib/tools/wadah';
import { Icon } from '../Icon';
import { useToast } from '../Toaster';
import { useTenang } from './bersama';
import { FileDrop, FileList, Galat, PindahTool, Progress, ResultPanel, rinciGambar, useBerkas, useKerja, usePekerja } from './berkas';

type I = Info | InfoPdf;
type B = Berkas<I>;
const PERIKSA = (p: Pekerja, file: File): Promise<I> => p.minta({ apa: 'periksaGabung', file });
const terkunci = (b: B) => b.info?.jenis === 'pdf' && !!b.info.minta;
const pilihan = (b: B) => (b.info?.jenis === 'pdf' && !b.info.minta ? bacaRentang(b.rentang ?? '', b.info.halaman) : { halaman: b.info && !terkunci(b) ? [0] : [], galat: '' });
const lengkap = (b: B) => !!b.info && !b.galat && !terkunci(b) && !pilihan(b).galat;
const rinci = (i: I) => (i.jenis !== 'pdf' ? `${rinciGambar(i)}, menjadi 1 halaman A4` : i.minta ? ', perlu sandi' : `, ${i.halaman} halaman`);

/** Kotak sandi satu file. Nilainya hanya dibaca dari kolomnya saat Buka ditekan, lalu kolomnya langsung dikosongkan. */
function Sandi({ b, sibuk, onBuka }: { b: B; sibuk: boolean; onBuka: (sandi: string) => Promise<void> }) {
  const input = useRef<HTMLInputElement>(null);
  const [membuka, setMembuka] = useState(false);
  const salah = b.info?.jenis === 'pdf' && b.info.minta === 'salah' && !membuka, id = `gb-sandi-${b.id}`;
  const buka = async () => {
    const el = input.current!, sandi = el.value;
    if (!sandi || membuka) return el.focus();
    el.value = '';
    setMembuka(true);
    await onBuka(sandi);
    setMembuka(false);
    input.current?.focus();
  };
  return (
    <>
      <label htmlFor={id}>Sandi untuk membuka file ini</label>
      <div>
        <input ref={input} id={id} className="inp" type="password" autoComplete="off" autoCapitalize="off" spellCheck={false} readOnly={membuka} disabled={sibuk} aria-invalid={salah || undefined} aria-describedby={`${id}-p`} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void buka(); } }} />
        <button type="button" className="btn out" disabled={sibuk} aria-busy={membuka || undefined} onClick={() => void buka()}>{membuka ? 'Membuka...' : 'Buka'}</button>
      </div>
      <small id={`${id}-p`} role="status" className={salah ? 'bad' : undefined}>{salah ? 'Sandinya belum cocok. Periksa huruf besar dan kecilnya, lalu coba lagi.' : 'Dipakai sekali di browsermu, tidak disimpan.'}</small>
    </>
  );
}

function Rentang({ b, galat, jumlah, sibuk, onUbah }: { b: B; galat: string; jumlah: number; sibuk: boolean; onUbah: (s: string) => void }) {
  const [tenang, tetapkan] = useTenang(galat), id = `gb-hal-${b.id}`, tampil = galat && tenang;
  return (
    <>
      <label htmlFor={id}>Halaman yang diambil</label>
      <input id={id} className="inp" type="text" autoComplete="off" placeholder="Semua, atau 1-3, 5" defaultValue={b.rentang} disabled={sibuk} aria-invalid={!!tampil || undefined} aria-describedby={`${id}-p`} onInput={(e) => onUbah(e.currentTarget.value)} onBlur={() => tetapkan(galat)} />
      <small id={`${id}-p`} role="status" className={tampil ? 'bad' : undefined}>{tampil ? galat : galat ? '' : `${jumlah} halaman dipakai`}</small>
    </>
  );
}

export function GabungTool() {
  const toast = useToast();
  const [nama, setNama] = useState(NAMA_AWAL), [membuka, setMembuka] = useState(0);
  const pekerja = usePekerja();
  const { maju, hasil: H, galat, utama, jalankan, batal, bersihkan } = useKerja<'gabung'>(pekerja);
  const D = useBerkas<I>(pekerja, PERIKSA, bersihkan, wadahGabung, BATAS_GABUNG), { tambah, kotak: isiAwal } = D;
  const pasang = useCallback((el: HTMLDivElement | null) => {
    if (el) setNama(el.querySelector<HTMLInputElement>('#gb-nama')!.value);
    isiAwal(el);
  }, [isiAwal]);

  /* PDF dari dialog sukses dokumen. Dokumen yang sama tidak masuk dua kali walau tombolnya ditekan lagi atau diunduh ulang. */
  useEffect(() => {
    void (async () => {
      for (const { file, contoh } of ambilPdf()) {
        const sidik = await sidikPdf(file), ada = wadahGabung.isi;
        if (ada.some((b) => b.sidik === sidik)) { toast(`${file.name} sudah ada di daftar.`, 'info'); continue; }
        if (ada.some((b) => b.sidik && b.name === file.name)) toast(`Ada versi lain dari ${file.name} di daftar. Hapus yang tidak dipakai.`, 'info');
        tambah([file], { sidik, contoh });
      }
    })();
  }, [tambah, toast]);

  const L = D.daftar, ikut = L.filter(lengkap), salah = L.filter((b) => pilihan(b).galat), tidak = L.filter((b) => b.galat || terkunci(b));
  const total = ikut.reduce((n, b) => n + pilihan(b).halaman.length, 0), lebih = total > BATAS_GABUNG.halaman;
  const sibuk = !!maju, bersandi = ikut.some((b) => b.info?.jenis === 'pdf' && b.info.bersandi);
  const pdf = H?.blob ? new File([H.blob], namaGabungan(nama), { type: 'application/pdf' }) : null;
  const kurang = !L.length || D.memeriksa || membuka ? ''
    : salah.length ? `Perbaiki dulu pilihan halaman di ${salah.map((b) => b.name).join(', ')}.`
      : lebih ? `Totalnya ${total} halaman, padahal batasnya ${BATAS_GABUNG.halaman}. Kurangi file atau pilih sebagian halamannya.`
        : ikut.length < 2 ? 'Perlu minimal 2 file yang siap.' : '';

  const bukaSandi = async (b: B, sandi: string) => {
    const li = document.getElementById(`gb-sandi-${b.id}`)?.closest('li');
    setMembuka((n) => n + 1);
    const x = await pekerja.minta({ apa: 'periksaGabung', file: b.file, sandi }).then((info) => ({ info }), (e: Error) => (e instanceof Batal ? {} : { galat: e.message }));
    bersihkan();
    flushSync(() => { setMembuka((n) => n - 1); D.ubah(b.id, x); });
    // kolom sandi hilang bila berhasil: fokus pindah ke isian berikutnya di baris yang sama
    if (li && !li.querySelector('[type=password]')) (li.querySelector<HTMLElement>('input') ?? li.querySelector<HTMLElement>('.bk-d'))?.focus();
  };
  const bagikan = async () => {
    const r = await shareFiles([pdf!], pdf!.name);
    if (r === 'gesture') toast('PDF sudah siap. Tekan Bagikan sekali lagi.', 'info');
    if (r === 'fail') toast('Tidak bisa membagikan dari perangkat ini. Unduh PDF saja.', 'err');
  };

  return (
    <div className="tb" ref={pasang}>
      <FileDrop id="gb-file" accept="application/pdf,image/jpeg,image/png,image/webp" jenis="PDF atau Gambar" sibuk={sibuk} ada={!!L.length} batas="PDF, JPG, PNG, dan WebP. Maksimal 20 file, 50 MB per PDF, 25 MB per gambar, 100 MB total, dan 500 halaman." onFile={tambah} />
      <Galat>{D.pesan}</Galat>
      {L.length ? (
        <>
          <FileList
            daftar={L} sibuk={sibuk} rinci={rinci} siap={lengkap} onHapus={D.hapus} onHapusSemua={D.hapusSemua} onSusun={D.susun}
            isian={(b) => {
              const i = b.info, kunci = terkunci(b), banyak = i?.jenis === 'pdf' && i.halaman > 1;
              if (b.galat || !(b.contoh || kunci || banyak)) return null;
              return (
                // kolom di dalam baris yang bisa diseret: menyeret di sini memilih teks, bukan memindahkan baris
                <div className="gb-i" draggable onDragStart={(e) => { e.preventDefault(); e.stopPropagation(); }}>
                  {b.contoh ? <small className="bk-n">Masih memuat data contoh. Perbaiki dulu di editornya sebelum dikirim.</small> : null}
                  {kunci ? <Sandi b={b} sibuk={sibuk} onBuka={(s) => bukaSandi(b, s)} /> : null}
                  {banyak ? <Rentang b={b} galat={pilihan(b).galat} jumlah={pilihan(b).halaman.length} sibuk={sibuk} onUbah={(rentang) => { bersihkan(); D.ubah(b.id, { rentang }); }} /> : null}
                </div>
              );
            }}
          />
          <PindahTool daftar={L} sibuk={sibuk} />
          <p className="gb-t" role="status">{D.memeriksa ? 'Memeriksa file...' : <><b>Total {total} halaman</b> dari {ikut.length} file yang siap{tidak.length ? `, ${tidak.length} file tidak ikut` : ''}.</>}</p>
          {bersandi ? <p className="bk-i"><b>Hasilnya tidak bersandi.</b> Ada file bersandi di daftar ini, dan siapa pun bisa membuka hasil gabungannya.</p> : null}
        </>
      ) : null}
      <div className="gb-n">
        <label htmlFor="gb-nama">Nama file hasil</label>
        <input id="gb-nama" className="inp" type="text" autoComplete="off" defaultValue={NAMA_AWAL} disabled={sibuk} onInput={(e) => setNama(e.currentTarget.value)} />
      </div>
      <p className="bk-i"><b>Isi dan ukuran halaman tidak berubah.</b> Daftar file bertahan selama tab ini terbuka, jadi kamu bisa <Link href="/buat/cv/">membuat CV</Link> atau <Link href="/buat/surat-lamaran-kerja/">surat lamaran</Link> dulu, lalu kembali.</p>

      <Galat>{galat}</Galat>
      {maju ? <Progress maju={maju} onBatal={batal} /> : (
        <div className="tb-act">
          <button ref={utama} type="button" className="btn pri" disabled={ikut.length < 2 || !!kurang || D.memeriksa || !!membuka} aria-describedby="gb-kurang" onClick={() => void jalankan({ apa: 'gabung', files: ikut.map((b) => ({ nama: b.name, isi: (b.info?.jenis === 'pdf' && b.info.isi) || b.file, halaman: pilihan(b).halaman })) })}>
            <Icon name="files" /> Gabung{ikut.length > 1 ? ` ${ikut.length} File` : ' PDF'}
          </button>
          <small id="gb-kurang" className="gb-k">{kurang}</small>
        </div>
      )}
      {H ? (
        <ResultPanel judul={pdf ? 'PDF gabungan siap' : 'Tidak ada file yang berhasil digabung'} gagal={[...H.gagal, ...tidak.map((b) => ({ nama: b.name, pesan: b.galat ?? 'Sandinya belum dibuka.' }))]}>
          {pdf ? (
            <>
              <p><b><bdi>{pdf.name}</bdi></b><br />{H.halaman} halaman, {ukuranFile(pdf.size)}{bersandi ? ', tanpa sandi' : ''}</p>
              <div className="tb-act">
                <button type="button" className="btn pri" onClick={() => { saveBlob(pdf.name, pdf); toast('PDF diunduh.'); }}><Icon name="download" /> Unduh PDF</button>
                {canShareFiles([pdf]) ? <button type="button" className="btn out" onClick={() => void bagikan()}><Icon name="share-2" /> Bagikan</button> : null}
              </div>
            </>
          ) : null}
        </ResultPanel>
      ) : null}
    </div>
  );
}
