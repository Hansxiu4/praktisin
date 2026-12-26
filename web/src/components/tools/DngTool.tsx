'use client';
/* DNG ke JPG, PNG, atau PDF. Pengolahannya di lib/tools/gambar/dng.ts dan sumber.ts lewat Worker, satu foto pada satu waktu. */
import { useCallback, useRef, useState } from 'react';
import { BATAS_DNG } from '@/lib/tools/gambar/batas';
import { namaHasil, ukuranPiksel } from '@/lib/tools/gambar/nama';
import type { Info } from '@/lib/tools/gambar/proses';
import { Icon } from '../Icon';
import { FileDrop, FileList, Galat, HasilGambar, HasilPdf, PindahTool, Progress, periksaUntuk, rinciGambar, useBerkas, useKerja, usePekerja } from './berkas';

const PILIHAN = { jpg: 'JPG kualitas tertinggi', png: 'PNG', pdf: 'PDF' };
type Pilihan = keyof typeof PILIHAN;
const PERIKSA = periksaUntuk('dng');
const terpilih = (el: HTMLElement) => el.querySelector<HTMLInputElement>('[name=d-hasil]:checked')!.value as Pilihan;

export function DngTool() {
  const kotak = useRef<HTMLDivElement | null>(null);
  const [ke, setKe] = useState<Pilihan>('jpg');
  const [warna, setWarna] = useState(false);
  const pekerja = usePekerja();
  const { maju, hasil: H, galat, utama, jalankan, batal, bersihkan } = useKerja<'ubah' | 'pdf'>(pekerja);
  const B = useBerkas(pekerja, PERIKSA, bersihkan, undefined, BATAS_DNG), isiAwal = B.kotak;
  const pasang = useCallback((el: HTMLDivElement | null) => {
    kotak.current = el;
    if (el) setKe(terpilih(el));
    isiAwal(el);
  }, [isiAwal]);
  const siap = B.daftar.filter((b) => b.info), sibuk = !!maju, punya = siap.filter((b) => b.info!.kamera), kamera = warna && !!punya.length;
  const files = siap.map((b) => b.file);
  const rinci = (i: Info) => `${rinciGambar(i)}${i.kamera ? `, JPG kamera ${ukuranPiksel(...i.kamera)}` : ''}`;

  return (
    <div className="tb" ref={pasang}>
      <FileDrop id="d-file" accept="image/x-adobe-dng,.dng" jenis="DNG" sibuk={sibuk} ada={!!B.daftar.length} batas="Maksimal 10 file, 100 MB per file, dan 50 MP per foto." onFile={B.tambah} />
      <Galat>{B.pesan}</Galat>
      {B.daftar.length ? <FileList daftar={B.daftar} sibuk={sibuk} rinci={rinci} onHapus={B.hapus} onHapusSemua={B.hapusSemua} /> : null}
      <PindahTool daftar={B.daftar} sibuk={sibuk} />
      <fieldset className="tb-gaya" disabled={sibuk} onInput={() => { setKe(terpilih(kotak.current!)); bersihkan(); }}>
        <legend>Hasil</legend>
        {Object.entries(PILIHAN).map(([k, nama]) => <label key={k}><input type="radio" name="d-hasil" value={k} defaultChecked={k === 'jpg'} /><span>{nama}</span></label>)}
      </fieldset>
      {punya.length ? (
        <fieldset className="tb-gaya k2" disabled={sibuk}>
          <legend>Warna</legend>
          {[['Olah dari RAW', false], ['Pakai warna kamera', true]].map(([nama, v]) => (
            <label key={String(v)}><input type="radio" name="d-warna" checked={kamera === v} onChange={() => { setWarna(v as boolean); bersihkan(); }} /><span>{nama}</span></label>
          ))}
        </fieldset>
      ) : null}
      <p className="bk-i">{kamera
        ? <><b>Memakai JPG buatan kamera.</b> DNG ini memuat JPG beresolusi penuh, jadi warnanya sama seperti di aplikasi kamera.</>
        : <><b>Resolusi penuh.</b> Foto diolah dari data sensor, sehingga warna dan terangnya bisa berbeda dari aplikasi kamera.</>} Lokasi dan info kamera tidak ikut ke hasil.</p>

      <Galat>{galat}</Galat>
      {maju ? <Progress maju={maju} onBatal={batal} /> : (
        <div className="tb-act">
          <button ref={utama} type="button" className="btn pri" disabled={!siap.length || B.memeriksa} onClick={() => void jalankan(ke === 'pdf'
            ? { apa: 'pdf', files, opsi: { ukuran: 'a4', arah: 'otomatis', margin: 'kecil' }, kamera }
            : { apa: 'ubah', files, opsi: { ke, kualitas: 1, latar: '#ffffff', kamera } })}>
            <Icon name="aperture" /> Ubah {siap.length > 1 ? `${siap.length} Foto ` : ''}ke {ke.toUpperCase()}
          </button>
        </div>
      )}
      {H && 'hasil' in H ? <HasilGambar pekerja={pekerja} hasil={H.hasil} gagal={H.gagal} ke={ke === 'png' ? 'png' : 'jpg'} /> : null}
      {H && 'halaman' in H ? <HasilPdf hasil={H} nama={siap.length === 1 ? namaHasil(siap[0].name, 'pdf', new Set()) : 'foto.pdf'} /> : null}
    </div>
  );
}
