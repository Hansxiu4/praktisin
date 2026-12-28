'use client';
/* Potong Video: tanpa kompres ulang mulai dari frame kunci, atau tepat di waktu pilihan dengan kompres ulang. */
import { useCallback, useRef, useState } from 'react';
import { terlaluPanjang } from '@/lib/tools/video/batas';
import { bacaWaktu, kunciSebelum, tulisWaktu } from '@/lib/tools/video/waktu';
import { Icon } from '../Icon';
import { Isian } from './bersama';
import { Galat } from './berkas';
import { HasilPutar, MajuVideo, pasangBlob, PilihVideo, useVideo, type Video } from './video';

type Cara = 'cepat' | 'tepat';
const PENDEK = 0.1;

export function PotongVideoTool() {
  const [V, utama] = useVideo();
  const [cara, setCara] = useState<Cara>('cepat');
  const isiAwal = V.kotak;
  const pasang = useCallback((el: HTMLDivElement | null) => {
    if (el) setCara(el.querySelector<HTMLInputElement>('[name=c-cara]:checked')!.value as Cara);
    isiAwal(el);
  }, [isiAwal]);
  const tanpaTepat = !!V.bisa && !V.bisa.kompres, sibuk = !!V.maju, pakai: Cara = tanpaTepat ? 'cepat' : cara;
  return (
    <div className="tb" ref={pasang}>
      <PilihVideo V={V} id="c-file" durasi="" tolak={V.bisa && !V.bisa.dasar ? 'Versi browser ini belum bisa mengolah video.' : ''} />
      <fieldset className="tb-gaya k2" disabled={sibuk} onInput={(e) => { setCara((e.target as HTMLInputElement).value as Cara); V.bersihkan(); }}>
        <legend>Cara memotong</legend>
        <label><input type="radio" name="c-cara" value="cepat" defaultChecked /><span>Cepat, kualitas asli</span></label>
        <label><input type="radio" name="c-cara" value="tepat" disabled={tanpaTepat} /><span>Tepat</span></label>
      </fieldset>
      {tanpaTepat ? <p className="tb-info">Pilihan Tepat butuh Chrome atau Edge versi terbaru, atau Safari 16.4 ke atas.</p> : null}
      {V.info && V.file ? <Potongan key={`${V.file.name}${V.file.size}${V.file.lastModified}`} V={V} cara={pakai} utama={utama} /> : (
        <>
          <Keterangan cara={pakai} />
          <div className="tb-act"><button type="button" className="btn pri" disabled><Icon name="scissors" /> Potong Video</button></div>
        </>
      )}
    </div>
  );
}

const Keterangan = ({ cara }: { cara: Cara }) => (
  <p className="bk-i">{cara === 'cepat'
    ? <><b>Tanpa kompres ulang.</b> Gambar dan suara disalin apa adanya, tetapi awalnya bisa bergeser ke titik terdekat yang bisa dipotong.</>
    : <><b>Tepat di waktu pilihanmu.</b> Videonya dikompres ulang dengan kualitas tinggi, jadi ada sedikit detail yang hilang.</>} Lokasi dan info kamera dibuang.</p>
);

function Potongan({ V, cara, utama }: { V: Video; cara: Cara; utama: React.RefObject<HTMLButtonElement | null> }) {
  const info = V.info!, file = V.file!, total = info.detik, sibuk = !!V.maju;
  const video = useRef<HTMLVideoElement>(null), tujuan = useRef<number | null>(null), jaga = useRef({ jam: 0, ulang: false });
  const [url, setUrl] = useState(''), [mati, setMati] = useState(false);
  const [R, setR] = useState<[number, number]>([0, total]);
  const [teks, setTeks] = useState<[string, string]>([tulisWaktu(0), tulisWaktu(total)]);
  const pasang = useCallback((el: HTMLElement | null) => pasangBlob(el, file, setUrl), [file]);
  const [awal, akhir] = R, salah = teks.map((t, i) => { const d = bacaWaktu(t); return d === null || d > total + 0.05 || Math.abs(d - R[i]) > 0.06; });
  /** Satu lompatan pada satu waktu: menyeret geseran mengirim puluhan posisi, dan yang dipakai hanya yang terakhir. */
  const lompat = (d: number | null) => {
    const v = video.current;
    tujuan.current = d;
    if (!v || d === null || v.seeking) return;
    tujuan.current = null;
    v.currentTime = d;
  };
  /** Pemutar Chromium sesekali tidak pernah menyelesaikan lompatannya; sesudah 3 detik dimuat ulang, satu kali. */
  const melompat = () => {
    const J = jaga.current, v = video.current!;
    clearTimeout(J.jam);
    J.jam = window.setTimeout(() => {
      if (!v.isConnected || !v.seeking || J.ulang) return;
      const d = tujuan.current ?? v.currentTime;
      J.ulang = true;
      tujuan.current = null;
      v.load();
      v.currentTime = d;
    }, 3000);
  };
  const sampai = () => {
    clearTimeout(jaga.current.jam);
    jaga.current.ulang = false;
    lompat(tujuan.current);
  };
  const geser = (i: 0 | 1, d: number, tulis = true) => {
    const v = i ? Math.min(total, Math.max(d, awal + PENDEK)) : Math.max(0, Math.min(d, akhir - PENDEK));
    setR(i ? [awal, v] : [v, akhir]);
    if (tulis) setTeks((T) => (i ? [T[0], tulisWaktu(v)] : [tulisWaktu(v), T[1]]));
    lompat(v);
    V.bersihkan();
  };
  const ketik = (i: 0 | 1, s: string) => {
    setTeks((T) => (i ? [T[0], s] : [s, T[1]]));
    const d = bacaWaktu(s);
    if (d !== null && d <= total + 0.05 && (i ? d >= awal + PENDEK : d <= akhir - PENDEK)) geser(i, Math.min(d, total), false);
    else V.bersihkan();
  };
  const cepat = cara === 'cepat', mulai = cepat ? kunciSebelum(info.kunci, awal) : awal, beda = awal - mulai;
  const tolak = cepat ? '' : info.hdr ? 'Video ini HDR, jadi hanya bisa dipotong dengan Cepat, kualitas asli. Warnanya ikut utuh di sana.'
    : !info.terbuka ? 'Browser ini tidak bisa membuka gambar di video ini untuk dikompres ulang. Pakai Cepat, kualitas asli.'
      : terlaluPanjang(akhir - awal, V.batas.detik, V.batas, 'Perpendek pilihannya, atau pakai Cepat, kualitas asli.');
  return (
    <>
      <div ref={pasang} className="vd-p" style={{ '--r': info.w / info.h } as React.CSSProperties}>
        {mati ? <p className="tb-info">Pratinjau tidak bisa diputar di browser ini. Atur waktunya lewat isian di bawah.</p>
          : <video ref={video} controls playsInline preload="metadata" src={url || undefined} aria-label={`Pratinjau ${file.name}`} onSeeking={melompat} onSeeked={sampai} onError={(e) => { if (e.currentTarget.getAttribute('src')) setMati(true); }} />}
      </div>
      <div className="vd-r" style={{ '--a': awal / total, '--b': akhir / total } as React.CSSProperties}>
        <div className="vd-g" aria-hidden="true"><i /></div>
        {(['Awal', 'Akhir'] as const).map((nama, i) => (
          <div key={nama} className="vd-w">
            <label htmlFor={`c-geser-${i}`}>Geser {nama.toLowerCase()}</label>
            <input id={`c-geser-${i}`} type="range" min={0} max={total} step="any" value={R[i]} disabled={sibuk} aria-valuetext={tulisWaktu(R[i])}
              onChange={(e) => geser(i as 0 | 1, +e.target.value)}
              onKeyDown={(e) => { const n = { ArrowLeft: -0.1, ArrowDown: -0.1, ArrowRight: 0.1, ArrowUp: 0.1, PageDown: -1, PageUp: 1 }[e.key]; if (n) { e.preventDefault(); geser(i as 0 | 1, Math.round((R[i] + n) * 10) / 10); } }} />
            <label htmlFor={`c-waktu-${i}`}>{nama} (menit:detik)</label>
            <div>
              <Isian id={`c-waktu-${i}`} className="inp" inputMode="text" autoComplete="off" value={teks[i]} disabled={sibuk} aria-invalid={salah[i]} aria-describedby="c-info" onIsi={(v) => ketik(i as 0 | 1, v)} onBlur={() => { if (!salah[i]) setTeks((T) => (i ? [T[0], tulisWaktu(akhir)] : [tulisWaktu(awal), T[1]])); }} />
              {mati ? null : <button type="button" className="btn out" disabled={sibuk} onClick={() => geser(i as 0 | 1, video.current?.currentTime ?? 0)}>Pakai posisi video<span className="sr"> sebagai {nama.toLowerCase()}</span></button>}
            </div>
          </div>
        ))}
      </div>
      <p id="c-info" className="vd-k" aria-live="polite">
        {salah.some(Boolean) ? <span className="bad">Tulis waktu seperti 0:12,5. Awal harus sebelum akhir, dan akhir paling jauh {tulisWaktu(total)}.</span> : (
          <>Hasil: <b>{tulisWaktu(mulai)} sampai {tulisWaktu(akhir)}</b>, panjangnya {tulisWaktu(akhir - mulai)}.{' '}
            {cepat && beda > 0.05 ? `Dimulai ${beda.toLocaleString('id-ID', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} detik lebih awal dari pilihanmu, karena di sanalah video bisa dipotong tanpa dikompres ulang. Pilih Tepat bila awalnya harus pas.` : ''}</>
        )}
      </p>
      <Keterangan cara={cara} />
      <Galat>{tolak}</Galat>
      <Galat>{V.galat}</Galat>
      {V.maju ? <MajuVideo V={V} /> : (
        <div className="tb-act">
          <button ref={utama} type="button" className="btn pri" disabled={!V.siap || salah.some(Boolean) || !!tolak} onClick={() => { video.current?.pause(); void V.jalankan({ apa: 'potong', file, awal: mulai, akhir, tepat: !cepat }); }}><Icon name="scissors" /> Potong Video</button>
        </div>
      )}
      {V.hasil ? <HasilPutar hasil={V.hasil} asal={file} akhiran="-potongan" judul="Potongan siap" /> : null}
    </>
  );
}
