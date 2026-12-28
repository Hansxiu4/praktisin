'use client';
/* Ambil Audio: suara video disalin ke M4A, atau dibuka menjadi WAV. */
import { useCallback, useRef, useState } from 'react';
import { terlaluPanjang } from '@/lib/tools/video/batas';
import { Icon } from '../Icon';
import { Galat } from './berkas';
import { HasilPutar, MajuVideo, PilihVideo, useVideo } from './video';

type Ke = 'm4a' | 'wav';
const terpilih = (el: HTMLElement) => el.querySelector<HTMLInputElement>('[name=a-ke]:checked')!.value as Ke;

export function AmbilAudioTool() {
  const kotak = useRef<HTMLDivElement | null>(null), [V, utama] = useVideo(), isiAwal = V.kotak;
  const [pilihan, setPilihan] = useState<Ke>('m4a');
  const pasang = useCallback((el: HTMLDivElement | null) => {
    kotak.current = el;
    if (el) setPilihan(terpilih(el));
    isiAwal(el);
  }, [isiAwal]);
  const { info, batas } = V, tanpaWav = !!V.bisa && !V.bisa.suara, ke: Ke = tanpaWav ? 'm4a' : pilihan, ulang = !!info?.suara && info.suara.codec !== 'aac';
  const tolak = !info ? '' : !info.suara ? (info.catatan.length ? '' : 'Video ini tidak punya suara, jadi tidak ada yang bisa diambil. Pilih video lain.')
    : ke === 'm4a' && ulang && tanpaWav ? 'Suara video ini perlu dikompres ulang, dan browser ini belum bisa melakukannya. Coba di Chrome atau Edge versi terbaru.'
      : ke === 'wav' || ulang ? terlaluPanjang(info.detik, batas.wav, batas, ulang ? 'Potong dulu videonya di Potong Video.' : 'Pilih M4A, atau potong dulu videonya.') : '';
  return (
    <div className="tb" ref={pasang}>
      <PilihVideo V={V} id="a-file" durasi="" tolak={V.bisa && !V.bisa.dasar ? 'Versi browser ini belum bisa mengolah video.' : ''} />
      <Galat>{tolak}</Galat>
      <fieldset className="tb-gaya k2" disabled={!!V.maju} onInput={() => { setPilihan(terpilih(kotak.current!)); V.bersihkan(); }}>
        <legend>Format hasil</legend>
        <label><input type="radio" name="a-ke" value="m4a" defaultChecked /><span>M4A</span></label>
        <label><input type="radio" name="a-ke" value="wav" disabled={tanpaWav} /><span>WAV</span></label>
      </fieldset>
      {tanpaWav ? <p className="tb-info">Pilihan WAV butuh Chrome, Edge, atau Safari versi terbaru.</p> : null}
      <p className="bk-i">{ke === 'wav'
        ? <><b>Gelombang mentah tanpa kompresi.</b> Ukurannya besar, sekitar 11 MB per menit, dan cocok untuk disunting.</>
        : ulang ? <><b>Suaranya dikompres ulang.</b> Suara video ini {info!.suara!.codec.toUpperCase()}, sedangkan M4A memakai AAC.</>
          : <><b>Suara asli disalin apa adanya</b> bila formatnya AAC, seperti di hampir semua video HP. Selain itu dikompres ulang ke AAC.</>}</p>
      <Galat>{V.galat}</Galat>
      {V.maju ? <MajuVideo V={V} /> : (
        <div className="tb-act">
          <button ref={utama} type="button" className="btn pri" disabled={!V.siap || !info?.suara || !!tolak} onClick={() => void V.jalankan({ apa: 'audio', file: V.file!, ke })}><Icon name="audio-lines" /> Ambil Audio</button>
        </div>
      )}
      {V.hasil ? <HasilPutar hasil={V.hasil} asal={V.file!} akhiran="" judul="Audio siap" /> : null}
    </div>
  );
}
