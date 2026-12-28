'use client';
/* Kompres PDF: gambar di dalam PDF dikecilkan, teksnya tidak disentuh. Mesinnya di lib/tools/kecil/pdf.ts lewat Worker. */
import { useState } from 'react';
import { dasarNama, ukuranFile } from '@/lib/tools/gambar/nama';
import { MUTU, type MutuPdf } from '@/lib/tools/kecil/teks';
import { Icon } from '../Icon';
import { Galat, Progress, ResultPanel, useKerja, usePekerja } from './berkas';
import { DaftarHasil, PilihPdf, useSatuPdf } from './pdf';

export function KompresPdfTool() {
  const pekerja = usePekerja();
  const { maju, hasil: H, galat, utama, jalankan, batal, bersihkan } = useKerja<'kecilPdf'>(pekerja);
  const { kotak, ...D } = useSatuPdf(pekerja, bersihkan, { utuh: true }), F = D.siap, sibuk = !!maju;
  const [mutu, setMutu] = useState<MutuPdf>('seimbang');
  return (
    <div className="tb" ref={kotak}>
      <PilihPdf id="kc-file" D={D} pekerja={pekerja} sibuk={sibuk} onUbah={bersihkan} />
      {F?.bersandi ? <p className="bk-i"><b>Hasilnya tidak bersandi.</b> Pasang sandi lagi di Kunci PDF bila diperlukan.</p> : null}
      <fieldset className="tb-gaya k3 pg-d" disabled={sibuk}>
        <legend>Kualitas gambar</legend>
        {(Object.keys(MUTU) as MutuPdf[]).map((v) => <label key={v}><input type="radio" name="kc-mutu" value={v} checked={mutu === v} onChange={() => { setMutu(v); bersihkan(); }} /><span>{MUTU[v].nama}<small>{MUTU[v].ket}</small></span></label>)}
      </fieldset>
      <p className="bk-i"><b>Yang dikecilkan hanya gambarnya.</b> Foto dan hasil scan dikompres ulang, dan resolusinya dikurangi sampai batas yang kamu pilih. Teks tetap teks, jadi masih bisa dipilih dan dicari.</p>

      <Galat>{galat}</Galat>
      {maju ? <Progress maju={maju} satuan="gambar" onBatal={batal} /> : <div className="tb-act"><button ref={utama} type="button" className="btn pri" disabled={!F} onClick={() => void jalankan({ apa: 'kecilPdf', files: [{ name: F!.nama, isi: F!.isi }], mutu })}><Icon name="file-down" /> Kompres PDF</button></div>}
      {H?.blob ? (
        <DaftarHasil pekerja={pekerja} hasil={[{ nama: `${dasarNama(F?.nama ?? '')}-kecil.pdf`, blob: H.blob, ket: `${H.halaman} halaman, semula ${ukuranFile(H.sebelum)}` }]} judul={`${Math.floor(100 * (1 - H.blob.size / H.sebelum))}% lebih kecil`} zipNama="">
          <p>{H.diganti ? `${H.diganti} dari ${H.gambar} gambar dikompres ulang.` : 'Gambarnya tidak diubah; yang berkurang hanya susunan data di dalam file.'} Perbesar hasilnya dan periksa tulisan kecil sebelum mengirim.</p>
        </DaftarHasil>
      ) : null}
      {H && !H.blob ? (
        <ResultPanel judul="PDF ini sudah ringkas" gagal={[]}>
          <p>{H.bisa ? 'Gambar di dalamnya tidak menjadi lebih kecil pada kualitas ini.' : H.gambar ? 'Gambar di dalamnya memakai jenis yang tidak diubah di sini, misalnya scan hitam putih yang memang sudah padat.' : 'Isinya teks dan garis tanpa gambar, jadi tidak ada yang bisa dikecilkan.'} File aslimu tetap yang terbaik, dan tidak ada file baru yang dibuat.</p>
          {H.bisa && mutu !== 'kecil' ? <p>Coba kualitas yang lebih rendah bila ukurannya masih terlalu besar.</p> : null}
        </ResultPanel>
      ) : null}
    </div>
  );
}
