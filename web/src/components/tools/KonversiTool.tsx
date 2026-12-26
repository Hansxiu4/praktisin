'use client';
/* PNG ke JPG dan JPG ke PNG: satu mesin (lib/tools/gambar/proses.ts), dua halaman. */
import { useRouter } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';
import { titipBerkas } from '@/lib/tools/titipan';
import { Icon } from '../Icon';
import { FileDrop, FileList, Galat, HasilGambar, PindahTool, Progress, periksaUntuk, rinciGambar, useBerkas, useKerja, usePekerja } from './berkas';

const ARAH = {
  jpg: { dari: 'png', asal: 'PNG', hasil: 'JPG', balik: '/tools/jpg-ke-png/' },
  png: { dari: 'jpg', asal: 'JPG', hasil: 'PNG', balik: '/tools/png-ke-jpg/' },
} as const;
const PERIKSA = { jpg: periksaUntuk('jpg'), png: periksaUntuk('png') };

function Konversi({ ke }: { ke: 'jpg' | 'png' }) {
  const A = ARAH[ke], router = useRouter();
  const kotak = useRef<HTMLDivElement | null>(null);
  const [kecil, setKecil] = useState(false);
  const pekerja = usePekerja();
  const { maju, hasil: H, galat, utama, jalankan, batal, bersihkan } = useKerja<'ubah'>(pekerja);
  const B = useBerkas(pekerja, PERIKSA[ke], bersihkan), isiAwal = B.kotak;
  const pasang = useCallback((el: HTMLDivElement | null) => { kotak.current = el; isiAwal(el); }, [isiAwal]);

  const siap = B.daftar.filter((b) => b.info?.jenis === A.dari), terbalik = B.daftar.filter((b) => b.info?.jenis === ke);
  const transparan = siap.some((b) => b.info!.transparan), sibuk = !!maju;

  const mulai = () => {
    const el = kotak.current!, mutu = Number(el.querySelector<HTMLInputElement>('[name=k-mutu]:checked')?.value ?? 1);
    setKecil(mutu < 1);
    void jalankan({ apa: 'ubah', files: siap.map((b) => b.file), opsi: {
      ke, kualitas: mutu,
      latar: el.querySelector<HTMLInputElement>('#k-latar')?.value ?? '#ffffff',
    } });
  };
  const pindah = () => { titipBerkas(B.daftar.map((b) => b.file)); router.push(A.balik); };

  return (
    <div className="tb" ref={pasang}>
      <FileDrop id="k-file" accept="image/png,image/jpeg" jenis={A.asal} sibuk={sibuk} ada={!!B.daftar.length} onFile={B.tambah} />
      <Galat>{B.pesan}</Galat>
      {B.daftar.length ? <FileList daftar={B.daftar} sibuk={sibuk} rinci={rinciGambar} ket={(b) => (b.info?.jenis === ke ? `Sudah ${A.hasil}, tidak perlu diubah.` : '')} onHapus={B.hapus} onHapusSemua={B.hapusSemua} /> : null}
      <PindahTool daftar={B.daftar} sibuk={sibuk} />
      {terbalik.length ? (
        <div className="wa-g" id="k-balik">
          <p>{terbalik.length} file sudah berformat {A.hasil}. Mau mengubahnya ke {A.asal}? Semua file di daftar ikut dibawa.</p>
          <button type="button" className="btn out" disabled={sibuk} onClick={pindah}>Pindah ke {A.hasil} ke {A.asal} <Icon name="arrow-right" /></button>
        </div>
      ) : null}

      {ke === 'jpg' ? (
        <fieldset className="tb-gaya k2" disabled={sibuk} onInput={bersihkan}>
          <legend>Kualitas JPG</legend>
          <label><input type="radio" name="k-mutu" value="1" defaultChecked /><span>Kualitas tertinggi</span></label>
          <label><input type="radio" name="k-mutu" value="0.9" /><span>File lebih kecil</span></label>
        </fieldset>
      ) : null}
      {transparan ? (
        <label className="bk-c" htmlFor="k-latar">
          <input id="k-latar" type="color" defaultValue="#ffffff" disabled={sibuk} onInput={bersihkan} /> Warna latar untuk bagian transparan
        </label>
      ) : null}
      {ke === 'jpg'
        ? <p className="bk-i"><b>Resolusi tetap.</b> Kualitas tertinggi menjaga gambar sedekat mungkin dengan aslinya. Format JPG selalu membuang sedikit data, jadi simpan juga PNG-nya bila masih akan diedit.</p>
        : <p className="bk-i"><b>Resolusi tetap, tanpa kehilangan detail.</b> Ukuran file PNG biasanya membesar, dan kualitas JPG aslinya tidak bertambah.</p>}

      <Galat>{galat}</Galat>
      {maju ? <Progress maju={maju} onBatal={batal} /> : (
        <div className="tb-act">
          <button ref={utama} type="button" className="btn pri" disabled={!siap.length || B.memeriksa} onClick={mulai}>
            <Icon name="file-image" /> Ubah {siap.length > 1 ? `${siap.length} File ` : ''}ke {A.hasil}
          </button>
        </div>
      )}
      {H ? (
        <HasilGambar
          pekerja={pekerja} hasil={H.hasil} gagal={H.gagal} ke={ke}
          ket={(h) => (ke === 'jpg' && h.blob.size > h.sebelum ? `JPG ini lebih besar dari PNG aslinya. ${kecil ? 'Lebih baik tetap pakai PNG-nya.' : 'Coba pilih "File lebih kecil", atau tetap pakai PNG-nya.'}` : '')}
        />
      ) : null}
    </div>
  );
}

export const PngKeJpg = () => <Konversi ke="jpg" />;
export const JpgKePng = () => <Konversi ke="png" />;
