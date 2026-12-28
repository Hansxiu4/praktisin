'use client';
/* Bagian bersama tool video: memeriksa kemampuan browser, memilih satu video, progres dengan sisa waktu, dan hasil yang bisa
   diputar. Video hanya dibaca dari perangkat; tidak dikirim dan tidak disimpan. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { saveBlob } from '@/lib/export/save';
import { canShareFiles, shareFiles } from '@/lib/export/share';
import { bersihkanNama, ukuranFile, ukuranPiksel } from '@/lib/tools/gambar/nama';
import { BATAS_HP, BATAS_VIDEO, diHp, sebutBatas, terlaluBesar, type BatasVideo } from '@/lib/tools/video/batas';
import { cekDukungan, SARAN, type Dukungan } from '@/lib/tools/video/dukungan';
import { Batal, PekerjaVideo } from '@/lib/tools/video/klien';
import type { HasilVideo, InfoVideo, PerintahVideo } from '@/lib/tools/video/proses';
import { sebutLama, tulisWaktu } from '@/lib/tools/video/waktu';
import { Icon } from '../Icon';
import { useToast } from '../Toaster';
import { FileDrop, Galat, ResultPanel } from './berkas';

type Olah = Exclude<PerintahVideo, { apa: 'periksa' }>;
interface Maju { p: number; ulang: number; sisa: string }

/** Layar tetap menyala dan tab tidak tertutup tanpa sengaja selama proses. */
const jagaLayar = () => {
  let kunci: WakeLockSentinel | null = null, aktif = true;
  const minta = () => {
    if (document.visibilityState !== 'visible') return;
    void navigator.wakeLock?.request('screen').then((k) => { if (aktif) kunci = k; else void k.release(); }, () => {});
  };
  const tahan = (e: BeforeUnloadEvent) => e.preventDefault();
  minta();
  document.addEventListener('visibilitychange', minta); // kunci layar lepas sendiri saat tab ditinggalkan
  window.addEventListener('beforeunload', tahan);
  return () => {
    aktif = false;
    void kunci?.release();
    document.removeEventListener('visibilitychange', minta);
    window.removeEventListener('beforeunload', tahan);
  };
};

export function useVideo() {
  const toast = useToast();
  const [pekerja] = useState(() => new PekerjaVideo());
  const [bisa, setBisa] = useState<Dukungan | null>(null);
  const [batas, setBatas] = useState<BatasVideo>(BATAS_VIDEO);
  const [file, setFile] = useState<File | null>(null), [info, setInfo] = useState<InfoVideo | null>(null), [salah, setSalah] = useState(''), [pesan, setPesan] = useState('');
  const [maju, setMaju] = useState<Maju | null>(null), [hasil, setHasil] = useState<HasilVideo | null>(null), [galat, setGalat] = useState('');
  const utama = useRef<HTMLButtonElement>(null), jalan = useRef(false), [kembali, setKembali] = useState(0);
  useEffect(() => pekerja.pakai(), [pekerja]);
  useEffect(() => { if (kembali) utama.current?.focus(); }, [kembali]);
  useEffect(() => { void cekDukungan().then(setBisa); }, []);

  const bersihkan = useCallback(() => { if (jalan.current) pekerja.hentikan(); setHasil(null); setGalat(''); }, [pekerja]);
  const pilih = useCallback((L: File[]) => {
    if (!L.length) return;
    const f = L[0], B = diHp() ? BATAS_HP : BATAS_VIDEO, besar = terlaluBesar(f.size, B);
    bersihkan();
    setPesan(L.length > 1 ? `Satu video pada satu waktu. Yang dipakai: ${f.name}.` : '');
    setFile(f);
    setInfo(null);
    setSalah(besar);
    if (!besar) pekerja.minta({ apa: 'periksa', file: f }).then(setInfo, (e: Error) => { if (!(e instanceof Batal)) setSalah(e.message); });
  }, [bersihkan, pekerja]);
  const buang = () => { bersihkan(); pekerja.hentikan(); setFile(null); setInfo(null); setSalah(''); setPesan(''); };

  const jalankan = async (p: Olah) => {
    const lepas = jagaLayar(), mulai = Date.now();
    let ke = 1, sejak = mulai;
    jalan.current = true;
    setGalat('');
    setHasil(null);
    setMaju({ p: 0, ulang: 1, sisa: '' });
    try {
      setHasil(await pekerja.minta(p, (n, ulang) => {
        if (ulang !== ke) { ke = ulang; sejak = Date.now(); }
        const lama = (Date.now() - sejak) / 1000;
        setMaju({ p: n, ulang, sisa: n > 0.03 && lama > 1.5 && n < 1 ? sebutLama(lama * (1 - n) / n) : '' });
      }) as HasilVideo);
    } catch (e) {
      if (e instanceof Batal) toast('Dibatalkan. Tidak ada hasil yang disimpan.', 'info');
      else setGalat((e as Error).message);
      setKembali((n) => n + 1);
    }
    lepas();
    jalan.current = false;
    setMaju(null);
  };

  /** ref kotak tool: file yang dipilih sebelum JavaScript siap, dan batas menurut perangkatnya. */
  const kotak = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    setBatas(diHp() ? BATAS_HP : BATAS_VIDEO);
    const i = el.querySelector<HTMLInputElement>('input[type=file]');
    if (i?.files?.length) { pilih([...i.files]); i.value = ''; }
  }, [pilih]);
  const V = { bisa, batas, file, info, salah, pesan, maju, hasil, galat, pilih, buang, jalankan, batal: () => pekerja.hentikan(), bersihkan, kotak, siap: !!info && !maju };
  return [V, utama] as const; // ref terpisah: objek yang memuat ref tidak boleh dibaca saat render
}
export type Video = ReturnType<typeof useVideo>[0];

const CODEC: Record<string, string> = { avc: 'H.264', hevc: 'HEVC', vp8: 'VP8', vp9: 'VP9', av1: 'AV1', prores: 'ProRes' };
export const angkaFps = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: n < 29.99 && n % 1 > 0.05 ? 2 : 0 });

/** Pemilih dan keterangan video. `tolak`: alasan browser ini tidak bisa dipakai; pemilihnya diganti alasan itu. */
export function PilihVideo({ V, id, tolak, durasi }: { V: Video; id: string; tolak: string; durasi: string }) {
  const { file, info, salah, maju } = V;
  if (tolak) return <div className="vd-x" role="status"><h2>Browser ini belum bisa dipakai</h2><p>{tolak} {SARAN}</p></div>;
  return (
    <>
      <FileDrop id={id} satu accept="video/mp4,video/quicktime,video/webm,.mp4,.m4v,.mov,.webm" jenis="Video" sibuk={!!maju} ada={!!file} batas={`MP4, MOV, atau WebM. Maksimal ${sebutBatas(V.batas)}${durasi}.`} onFile={V.pilih} />
      <Galat>{V.pesan}</Galat>
      {file ? (
        <ul className="bk-l vd-f">
          <li>
            <div>
              <b><bdi>{file.name}</bdi></b>
              <small>{ukuranFile(file.size)}{info ? `, ${ukuranPiksel(info.w, info.h)}, ${tulisWaktu(info.detik)}, ${angkaFps(info.fps)} fps, ${CODEC[info.codec] ?? info.codec}${info.suara ? '' : ', tanpa suara'}` : salah ? '' : ', memeriksa...'}</small>
              {info?.catatan.map((c) => <span key={c} className="bk-n">{c}</span>)}
              {salah ? <small className="bad">{salah}</small> : null}
            </div>
            <div className="bk-x"><button type="button" className="bk-d" disabled={!!maju} aria-label={`Hapus ${file.name}`} title="Hapus" onClick={() => { V.buang(); document.getElementById(id)?.focus(); }}><Icon name="trash-2" /></button></div>
          </li>
        </ul>
      ) : null}
    </>
  );
}

export function MajuVideo({ V }: { V: Video }) {
  const batal = useRef<HTMLButtonElement>(null), { p, ulang, sisa } = V.maju!;
  useEffect(() => { batal.current?.focus(); }, []);
  const persen = Math.floor(p * 100);
  return (
    <div className="bk-p">
      <p aria-hidden="true"><b>{persen}%</b> {persen >= 100 ? 'Memeriksa hasil...' : sisa ? `Sisa ${sisa}` : 'Menghitung sisa waktu...'}{ulang > 1 ? ` (percobaan ${ulang}, supaya muat di target)` : ''}</p>
      <progress max={100} value={persen} aria-label="Progres" />
      <p className="vd-j">Biarkan tab ini terbuka sampai selesai. Layar dijaga tetap menyala bila browsermu mendukungnya.</p>
      <button ref={batal} type="button" className="btn out" onClick={V.batal}><Icon name="x" /> Batal</button>
      <p className="sr" role="status">Memproses video, {Math.floor(persen / 25) * 25} persen.</p>
    </div>
  );
}

/** ref kotak pemutar: alamat blob untuk isinya. Pemutar dikosongkan dulu dan alamatnya dicabut belakangan,
    karena Safari masih membacanya sesaat. */
export const pasangBlob = (el: HTMLElement | null, b: Blob, pakai: (u: string) => void) => {
  if (!el) return;
  const u = URL.createObjectURL(b);
  pakai(u);
  return () => {
    const m = el.querySelector<HTMLMediaElement>('video,audio');
    m?.removeAttribute('src');
    m?.load();
    setTimeout(() => URL.revokeObjectURL(u), 5e3);
  };
};

/** Hasil: diputar dulu, lalu diunduh atau dibagikan. */
export function HasilPutar({ hasil: H, asal, akhiran, judul }: { hasil: HasilVideo; asal: File; akhiran: string; judul: string }) {
  const toast = useToast();
  const nama = `${bersihkanNama(asal.name, /\.(mp4|m4v|mov|qt|webm)$/i) || 'video'}${akhiran}.${H.ext}`;
  const [url, setUrl] = useState('');
  const pasang = useCallback((el: HTMLElement | null) => pasangBlob(el, H.blob, setUrl), [H.blob]);
  const [bagi, setBagi] = useState<File | null>(null);
  useEffect(() => {
    const f = new File([H.blob], nama, { type: H.blob.type });
    queueMicrotask(() => setBagi(canShareFiles([f]) ? f : null));
  }, [H.blob, nama]);
  const bagikan = async () => {
    const r = await shareFiles([bagi!], nama);
    if (r === 'gesture') toast('Hasilnya sudah siap. Tekan Bagikan sekali lagi.', 'info');
    if (r === 'fail') toast('Tidak bisa membagikan dari perangkat ini. Unduh saja.', 'err');
  };
  if (H.asli) return <ResultPanel judul="Video asli dipertahankan" gagal={[]}><p>{H.catatan[0]} Tidak ada yang perlu diunduh.</p></ResultPanel>;
  const hemat = Math.round(100 * (1 - H.blob.size / asal.size)), suara = H.ext === 'm4a' || H.ext === 'wav';
  return (
    <ResultPanel judul={judul} gagal={[]}>
      <div ref={pasang} className="vd-p" style={{ '--r': H.w / (H.h || 1) } as React.CSSProperties}>
        {suara ? <audio controls preload="metadata" src={url || undefined} aria-label={`Putar ${nama}`} /> : <video controls playsInline preload="metadata" src={url || undefined} aria-label={`Putar ${nama}`} />}
      </div>
      <p>
        <b><bdi>{nama}</bdi></b><br />{suara ? '' : `${ukuranPiksel(H.w, H.h)}, `}{tulisWaktu(H.detik)}, {ukuranFile(H.blob.size)}
        {akhiran === '-kecil' && hemat > 0 ? <><br /><span className="vd-h">{ukuranFile(asal.size)} menjadi {ukuranFile(H.blob.size)}, lebih kecil {hemat}%</span></> : null}
      </p>
      {H.catatan.map((c) => <p key={c}>{c}</p>)}
      <div className="tb-act">
        <button type="button" className="btn pri" onClick={() => { saveBlob(nama, H.blob); toast(suara ? 'Audio diunduh.' : 'Video diunduh.'); }}><Icon name="download" /> Unduh {suara ? H.ext.toUpperCase() : 'Video'}</button>
        {bagi ? <button type="button" className="btn out" onClick={() => void bagikan()}><Icon name="share-2" /> Bagikan</button> : null}
      </div>
    </ResultPanel>
  );
}
