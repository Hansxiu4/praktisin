'use client';
/* Kompres Video: mode kualitas atau target ukuran. Pengompresannya di lib/tools/video/proses.ts lewat Worker. */
import { useCallback, useRef, useState } from 'react';
import { ukuranFile, ukuranPiksel } from '@/lib/tools/gambar/nama';
import { terlaluPanjang } from '@/lib/tools/video/batas';
import { bacaTargetMb, lajuMutu, lajuTarget, lajuTerendah, perkiraan, PILIHAN_SISI, sisiBisa, targetTerkecil, ukuranHasil, type MutuVideo, type Sumber } from '@/lib/tools/video/mutu';
import { Icon } from '../Icon';
import { Galat } from './berkas';
import { HasilPutar, MajuVideo, PilihVideo, useVideo } from './video';

const PILIHAN = {
  cara: ['Cara', [['mutu', 'Kualitas'], ['target', 'Target ukuran']]],
  mutu: ['Kualitas', [['tinggi', 'Tinggi'], ['seimbang', 'Seimbang'], ['kecil', 'Kecil']]],
  target: ['Ukuran paling besar', [['10', '10 MB'], ['16', '16 MB'], ['25', '25 MB'], ['50', '50 MB'], ['sendiri', 'Isi sendiri']]],
} as const;
const AWAL = { cara: 'mutu', mutu: 'seimbang', target: '16', isian: '', sisi: '' };
/** Dibaca dari DOM: pengguna bisa memilih sebelum JavaScript siap. */
const baca = (el: HTMLElement, lama: typeof AWAL): typeof AWAL => ({
  ...lama,
  ...Object.fromEntries([...Object.keys(PILIHAN), 'sisi'].flatMap((k) => { const i = el.querySelector<HTMLInputElement>(`[name=v-${k}]:checked`); return i ? [[k, i.value]] : []; })),
  isian: el.querySelector<HTMLInputElement>('#v-isian')?.value ?? lama.isian,
});

export function KompresVideoTool() {
  const kotak = useRef<HTMLDivElement | null>(null), [V, utama] = useVideo(), isiAwal = V.kotak;
  const [P, setP] = useState(AWAL);
  const pasang = useCallback((el: HTMLDivElement | null) => {
    kotak.current = el;
    if (el) setP((l) => baca(el, l));
    isiAwal(el);
  }, [isiAwal]);
  const { info, file, maju, hasil, batas } = V, sibuk = !!maju;
  const target = P.cara === 'target' ? (P.target === 'sendiri' ? bacaTargetMb(P.isian) : +P.target * 1e6) : null, salah = P.cara === 'target' && !target;
  const ada = info ? sisiBisa(info.w, info.h) : [], sisi = ada.includes(+P.sisi) ? +P.sisi : null;
  const [w, h] = info ? ukuranHasil(info.w, info.h, sisi) : [0, 0];
  const S: Sumber | null = info && { w, h, fps: info.fps, detik: info.detik, laju: info.laju, suara: info.suara ? (info.suara.salin ? info.suara.laju : 160e3) : 0 };
  const kira = S && !salah ? perkiraan(S, target ? lajuTarget(S, target) : lajuMutu(S, P.mutu as MutuVideo)) : 0;
  const kecil = !!S && !!target && file!.size > target && lajuTarget(S, target) < lajuTerendah(S);
  const tolakInfo = !info ? '' : info.hdr ? 'Video ini HDR. Mengubahnya ke warna biasa di browser bisa membuat warnanya pucat, jadi tidak diproses. Untuk memperkecil ukurannya tanpa mengubah warna, ambil bagian yang perlu di Potong Video dengan Cepat, atau ekspor versi SDR dari aplikasi videomu.'
    : !info.terbuka ? 'Browser ini tidak bisa membuka gambar di video ini. Coba di Safari atau Chrome versi terbaru.'
      : terlaluPanjang(info.detik, batas.detik, batas, 'Potong dulu videonya di Potong Video.');
  const pilih = (k: keyof typeof PILIHAN, kelas: string) => (
    <fieldset key={k} className={`tb-gaya ${kelas}`} disabled={sibuk}>
      <legend>{PILIHAN[k][0]}</legend>
      {PILIHAN[k][1].map(([v, l]) => <label key={v}><input type="radio" name={`v-${k}`} value={v} defaultChecked={P[k] === v} /><span>{l}</span></label>)}
    </fieldset>
  );
  return (
    <div className="tb" ref={pasang}>
      <PilihVideo V={V} id="v-file" durasi={` dan ${batas.detik / 60} menit`} tolak={V.bisa && !V.bisa.kompres ? 'Mengompres video membutuhkan kemampuan yang belum ada di browser ini.' : ''} />
      <Galat>{tolakInfo}</Galat>
      <div className="kp-o" onInput={() => { setP(baca(kotak.current!, P)); V.bersihkan(); }}>
        {pilih('cara', 'k2')}
        {P.cara === 'mutu' ? pilih('mutu', 'k3') : pilih('target', 'k5')}
        {P.cara === 'target' && P.target === 'sendiri' ? (
          <div className="gb-n">
            <label htmlFor="v-isian">Ukuran paling besar (MB)</label>
            <input id="v-isian" className="inp" inputMode="decimal" autoComplete="off" defaultValue={P.isian} disabled={sibuk} placeholder="Contoh: 30" aria-invalid={!!P.isian && salah} aria-describedby="v-isian-info" />
            <small id="v-isian-info" className={P.isian && salah ? 'bad' : undefined}>Isi angka 1 sampai 1.000. 1 MB dihitung 1.000.000 byte.</small>
          </div>
        ) : null}
        {ada.length ? (
          <fieldset className="tb-gaya k4" disabled={sibuk}>
            <legend>Resolusi</legend>
            {['', ...PILIHAN_SISI.filter((x) => ada.includes(x)).map(String)].map((v) => <label key={v}><input type="radio" name="v-sisi" value={v} defaultChecked={(sisi ?? '') === (v && +v)} /><span>{v ? `${v}p` : 'Tetap'}</span></label>)}
          </fieldset>
        ) : null}
      </div>
      <p className="vd-k" aria-live="polite">
        {!S || tolakInfo || salah ? '' : kecil ? <span className="bad">Target itu terlalu kecil untuk video ini. Pilih minimal {targetTerkecil(S)} MB{Math.min(w, h) > 480 ? ', atau kurangi resolusinya' : ''}.</span>
          : target && file!.size <= target ? 'Ukuran videonya sudah di bawah target.' : <>Perkiraan hasil: <b>{ukuranFile(kira)}</b>, {ukuranPiksel(w, h)}, {info!.fps ? 'frame rate tetap' : ''}</>}
      </p>
      <p className="bk-i"><b>{sisi ? `Resolusi dikurangi ke ${sisi}p.` : 'Resolusi tetap.'}</b> Frame rate, durasi, dan arah video tidak berubah. Mengompres video selalu membuang sebagian data gambarnya, jadi simpan file aslinya. Lokasi dan info kamera dibuang.</p>
      <Galat>{V.galat}</Galat>
      {maju ? <MajuVideo V={V} /> : (
        <div className="tb-act">
          <button ref={utama} type="button" className="btn pri" disabled={!V.siap || !!tolakInfo || salah || kecil} onClick={() => void V.jalankan({ apa: 'kompres', file: file!, mutu: P.mutu as MutuVideo, target, sisi })}><Icon name="shrink" /> Kompres Video</button>
        </div>
      )}
      {hasil ? <HasilPutar hasil={hasil} asal={file!} akhiran="-kecil" judul="Video siap" /> : null}
    </div>
  );
}
