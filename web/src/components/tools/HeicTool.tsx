'use client';
/* HEIC ke JPG atau PNG. Pembukanya di lib/tools/gambar/sumber.ts: browser bila bisa, selain itu libheif. */
import { useCallback, useRef, useState } from 'react';
import { Icon } from '../Icon';
import { FileDrop, FileList, Galat, HasilGambar, PindahTool, Progress, periksaUntuk, rinciGambar, useBerkas, useKerja, usePekerja } from './berkas';

const PILIHAN = {
  tinggi: ['JPG kualitas tertinggi', 'jpg', 1],
  kecil: ['JPG lebih kecil', 'jpg', 0.85],
  png: ['PNG', 'png', 1],
} as const;
type Pilihan = keyof typeof PILIHAN;
const PERIKSA = periksaUntuk('heic');
const terpilih = (el: HTMLElement) => el.querySelector<HTMLInputElement>('[name=h-hasil]:checked')!.value as Pilihan;

export function HeicTool() {
  const kotak = useRef<HTMLDivElement | null>(null);
  const [pilihan, setPilihan] = useState<Pilihan>('tinggi');
  const pekerja = usePekerja();
  const { maju, hasil: H, galat, utama, jalankan, batal, bersihkan } = useKerja<'ubah'>(pekerja);
  const B = useBerkas(pekerja, PERIKSA, bersihkan), isiAwal = B.kotak;
  const pasang = useCallback((el: HTMLDivElement | null) => {
    kotak.current = el;
    if (el) setPilihan(terpilih(el));
    isiAwal(el);
  }, [isiAwal]);
  const siap = B.daftar.filter((b) => b.info), sibuk = !!maju, [, ke, kualitas] = PILIHAN[pilihan];

  return (
    <div className="tb" ref={pasang}>
      <FileDrop id="h-file" accept="image/heic,image/heif,.heic,.heif,.hif" jenis="HEIC" sibuk={sibuk} ada={!!B.daftar.length} onFile={B.tambah} />
      <Galat>{B.pesan}</Galat>
      {B.daftar.length ? <FileList daftar={B.daftar} sibuk={sibuk} rinci={rinciGambar} onHapus={B.hapus} onHapusSemua={B.hapusSemua} /> : null}
      <PindahTool daftar={B.daftar} sibuk={sibuk} />
      <fieldset className="tb-gaya" disabled={sibuk} onInput={() => { setPilihan(terpilih(kotak.current!)); bersihkan(); }}>
        <legend>Hasil</legend>
        {Object.entries(PILIHAN).map(([k, [nama]]) => <label key={k}><input type="radio" name="h-hasil" value={k} defaultChecked={k === 'tinggi'} /><span>{nama}</span></label>)}
      </fieldset>
      <p className="bk-i"><b>Resolusi tetap.</b> {ke === 'png' ? 'PNG menyimpan semua piksel, tetapi filenya jauh lebih besar.' : 'Format JPG selalu membuang sedikit data, jadi simpan juga foto HEIC aslinya.'} Lokasi dan info HP tidak ikut ke hasil. Dari Live Photo, yang diubah hanya fotonya.</p>

      <Galat>{galat}</Galat>
      {maju ? <Progress maju={maju} onBatal={batal} /> : (
        <div className="tb-act">
          <button ref={utama} type="button" className="btn pri" disabled={!siap.length || B.memeriksa} onClick={() => void jalankan({ apa: 'ubah', files: siap.map((b) => b.file), opsi: { ke, kualitas, latar: '#ffffff' } })}>
            <Icon name="smartphone" /> Ubah {siap.length > 1 ? `${siap.length} Foto ` : ''}ke {ke.toUpperCase()}
          </button>
        </div>
      )}
      {H ? <HasilGambar pekerja={pekerja} hasil={H.hasil} gagal={H.gagal} ke={ke} /> : null}
    </div>
  );
}
