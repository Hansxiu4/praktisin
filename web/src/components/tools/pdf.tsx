'use client';
/* Bagian bersama tool PDF: kotak sandi, pemilih satu PDF, gambar kecil halaman, dan daftar file hasil. */
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { saveBlob } from '@/lib/export/save';
import type { Penampil } from '@/lib/tools/atur/penampil';
import type { InfoPdf } from '@/lib/tools/gabung/pdf';
import { BATAS_SATU_PDF, type Batas } from '@/lib/tools/gambar/batas';
import { Batal, type Pekerja } from '@/lib/tools/gambar/klien';
import { ukuranFile } from '@/lib/tools/gambar/nama';
import type { Gagal } from '@/lib/tools/gambar/proses';
import type { Berkas } from '@/lib/tools/wadah';
import { Icon } from '../Icon';
import { useToast } from '../Toaster';
import { FileDrop, FileList, Galat, ResultPanel, useBerkas } from './berkas';

/** Kotak sandi satu file. Nilainya hanya dibaca dari kolomnya saat Buka ditekan, lalu kolomnya langsung dikosongkan. */
export function Sandi({ id, salah: keliru, sibuk, onBuka }: { id: string; salah: boolean; sibuk: boolean; onBuka: (sandi: string) => Promise<void> }) {
  const input = useRef<HTMLInputElement>(null);
  const [membuka, setMembuka] = useState(false);
  const salah = keliru && !membuka;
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

const PERIKSA = (p: Pekerja, file: File): Promise<InfoPdf> => p.minta({ apa: 'periksaPdf', file }), PERIKSA_UTUH = (p: Pekerja, file: File): Promise<InfoPdf> => p.minta({ apa: 'periksaPdf', file, utuh: true });
/** Satu PDF pada satu waktu, sudah diperiksa dan sudah terbuka kuncinya. `siap` kosong selama belum bisa diolah.
    `utuh`: dokumennya tidak disalin per halaman, jadi formulirnya tetap bisa diisi. */
export function useSatuPdf(pekerja: Pekerja, berubah: () => void, { utuh = false, batas = BATAS_SATU_PDF }: { utuh?: boolean; batas?: Batas } = {}) {
  const D = useBerkas<InfoPdf>(pekerja, utuh ? PERIKSA_UTUH : PERIKSA, berubah, undefined, batas), b = D.daftar[0] as Berkas<InfoPdf> | undefined;
  const siap = b?.info && !b.info.minta && !b.galat ? { id: b.id, nama: b.name, isi: b.info.isi ?? b.file, halaman: b.info.halaman, bersandi: b.info.bersandi } : null;
  return { ...D, b, siap, utuh };
}
export type SatuPdf = Omit<ReturnType<typeof useSatuPdf>, 'kotak'>;

export function PilihPdf({ id, D, pekerja, sibuk, onUbah }: { id: string; D: SatuPdf; pekerja: Pekerja; sibuk: boolean; onUbah: () => void }) {
  const bukaSandi = async (b: Berkas<InfoPdf>, sandi: string) => {
    const li = document.getElementById(`${id}-sandi`)?.closest('li');
    const x = await pekerja.minta({ apa: 'periksaPdf', file: b.file, sandi, utuh: D.utuh }).then((info) => ({ info }), (e: Error) => (e instanceof Batal ? {} : { galat: e.message }));
    onUbah();
    flushSync(() => D.ubah(b.id, x));
    if (li && !li.querySelector('[type=password]')) li.querySelector<HTMLElement>('.bk-d')?.focus(); // kolom sandinya hilang
  };
  return (
    <>
      <FileDrop id={id} satu accept="application/pdf" jenis="PDF" sibuk={sibuk} ada={!!D.b} batas="Satu PDF, maksimal 100 MB dan 2.000 halaman." onFile={D.tambah} />
      <Galat>{D.pesan}</Galat>
      {D.b ? (
        <FileList
          daftar={D.daftar} sibuk={sibuk} siap={(b) => !b.info?.minta} rinci={(i) => (i.minta ? ', perlu sandi' : `, ${i.halaman} halaman`)} onHapus={D.hapus} onHapusSemua={D.hapusSemua}
          isian={(b) => (b.info?.minta && !b.galat ? <div className="gb-i"><Sandi id={`${id}-sandi`} salah={b.info.minta === 'salah'} sibuk={sibuk} onBuka={(s) => bukaSandi(b, s)} /></div> : null)}
        />
      ) : null}
    </>
  );
}

/** PDF yang siap digambar di layar. Ditutup saat filenya diganti atau halamannya ditinggalkan. */
export function usePenampil(isi: Blob | null) {
  const [S, setS] = useState<{ isi: Blob; P?: Penampil; galat?: string } | null>(null);
  useEffect(() => {
    if (!isi) return;
    let hidup = true, P: Penampil | undefined;
    void import('@/lib/tools/atur/penampil').then((m) => m.Penampil.buka(isi)).then((p) => { if (hidup) { P = p; setS({ isi, P }); } else p.tutup(); }, (e: Error) => { if (hidup) setS({ isi, galat: e.message }); });
    return () => { hidup = false; P?.tutup(); };
  }, [isi]);
  return S?.isi === isi ? S : null;
}

/** Gambar kecil satu halaman: dibuat saat hampir terlihat, dan memorinya dilepas saat jauh. */
export const Lukisan = memo(function Lukisan({ P, n, putar = 0, sisi = 180 }: { P?: Penampil; n: number; putar?: number; sisi?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ada, setAda] = useState<'' | 'ada' | 'gagal'>('');
  useEffect(() => {
    const k = ref.current;
    if (!k || !P) return;
    let henti: AbortController | null = null;
    const lepas = () => { henti?.abort(); henti = null; k.width = k.height = 0; };
    const O = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) { lepas(); setAda(''); return; }
      if (henti) return;
      const c = henti = new AbortController();
      P.kecil(n, k, sisi * Math.min(2, devicePixelRatio || 1), c.signal).then(() => { if (!c.signal.aborted) setAda('ada'); }, () => { if (!c.signal.aborted) setAda('gagal'); });
    }, { root: k.closest('.ap-g'), rootMargin: '500px' });
    O.observe(k.parentElement!);
    return () => { O.disconnect(); lepas(); };
  }, [P, n, sisi]);
  return (
    <span className="ap-l" data-ada={ada || undefined}>
      <canvas ref={ref} width={0} height={0} style={{ rotate: `${putar}deg` }} aria-hidden="true" />
      {ada === 'gagal' ? <small>Tidak bisa ditampilkan</small> : null}
    </span>
  );
});

export interface FileHasil { nama: string; blob: Blob; ket: string; catatan?: string }
const TAMPIL = 20;
/** File jadi: satu per satu, atau semuanya dalam ZIP. Daftar yang panjang diringkas; ZIP selalu memuat semuanya. */
export function DaftarHasil({ pekerja, hasil, gagal = [], judul, zipNama, children }: { pekerja: Pekerja; hasil: FileHasil[]; gagal?: Gagal[]; judul: string; zipNama: string; children?: React.ReactNode }) {
  const toast = useToast();
  const [mengemas, setMengemas] = useState(false);
  const zip = useCallback(async () => {
    setMengemas(true);
    try {
      saveBlob(zipNama, await pekerja.minta({ apa: 'zip', files: hasil.map(({ nama, blob }) => ({ nama, blob })) }));
      toast('ZIP diunduh.');
    } catch {
      toast('ZIP gagal dibuat. Unduh filenya satu per satu.', 'err');
    }
    setMengemas(false);
  }, [hasil, pekerja, toast, zipNama]);
  const banyak = hasil.length > 1, masalah = hasil.filter((h) => h.catatan);
  return (
    <ResultPanel judul={judul} gagal={gagal}>
      {masalah.length ? <p className="bk-e"><Icon name="circle-alert" /><span><b>{masalah.slice(0, 5).map((h) => h.nama).join(', ')}{masalah.length > 5 ? `, dan ${masalah.length - 5} lainnya` : ''}.</b> {masalah[0].catatan}</span></p> : null}
      {banyak ? <div className="tb-act"><button type="button" className="btn pri" disabled={mengemas} aria-busy={mengemas} onClick={() => void zip()}><Icon name="download" /> Unduh Semua (ZIP)</button></div> : null}
      <ul className="bk-l">
        {hasil.slice(0, TAMPIL).map((h) => (
          <li key={h.nama}>
            <div><b><bdi>{h.nama}</bdi></b><small>{h.ket}, {ukuranFile(h.blob.size)}</small></div>
            <button type="button" className={banyak ? 'btn out' : 'btn pri'} aria-label={`Unduh ${h.nama}`} onClick={() => saveBlob(h.nama, h.blob)}><Icon name="download" /> Unduh</button>
          </li>
        ))}
      </ul>
      {hasil.length > TAMPIL ? <p>{hasil.length - TAMPIL} file lainnya ada di dalam ZIP.</p> : null}
      {children}
    </ResultPanel>
  );
}
