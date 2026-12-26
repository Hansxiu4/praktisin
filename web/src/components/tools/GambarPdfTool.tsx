'use client';
/* Gambar ke PDF: urutan file, kertas, arah, dan margin. Pembuatannya di lib/tools/gambar/pdf.ts lewat Worker. */
import { useCallback, useRef, useState } from 'react';
import { saveBlob } from '@/lib/export/save';
import { canShareFiles, shareFiles } from '@/lib/export/share';
import { namaHasil, ukuranFile } from '@/lib/tools/gambar/nama';
import type { OpsiPdf } from '@/lib/tools/gambar/pdf';
import { Icon } from '../Icon';
import { useToast } from '../Toaster';
import { FileDrop, FileList, Galat, PindahTool, Progress, ResultPanel, periksaUntuk, rinciGambar, useBerkas, useKerja, usePekerja } from './berkas';

const PILIHAN = {
  ukuran: ['Ukuran halaman', [['a4', 'A4'], ['f4', 'F4'], ['letter', 'Letter'], ['gambar', 'Ikuti gambar']]],
  arah: ['Arah halaman', [['otomatis', 'Otomatis'], ['tegak', 'Tegak'], ['mendatar', 'Mendatar']]],
  margin: ['Margin', [['tanpa', 'Tanpa'], ['kecil', 'Kecil'], ['normal', 'Normal']]],
} as const;
const PERIKSA = periksaUntuk('pdf');
const AWAL: OpsiPdf = { ukuran: 'a4', arah: 'otomatis', margin: 'kecil' };
const bacaOpsi = (el: HTMLElement) => Object.fromEntries(Object.keys(PILIHAN).map((k) => [k, el.querySelector<HTMLInputElement>(`[name=g-${k}]:checked`)!.value])) as unknown as OpsiPdf;

export function GambarPdfTool() {
  const toast = useToast();
  const kotak = useRef<HTMLDivElement | null>(null);
  const [opsi, setOpsi] = useState(AWAL);
  const pekerja = usePekerja();
  const { maju, hasil: H, galat, utama, jalankan, batal, bersihkan } = useKerja<'pdf'>(pekerja);
  const B = useBerkas(pekerja, PERIKSA, bersihkan), isiAwal = B.kotak;
  const pasang = useCallback((el: HTMLDivElement | null) => {
    kotak.current = el;
    if (el) setOpsi(bacaOpsi(el));
    isiAwal(el);
  }, [isiAwal]);

  const siap = B.daftar.filter((b) => b.info), sibuk = !!maju;
  const pdf = H?.blob ? new File([H.blob], siap.length === 1 ? namaHasil(siap[0].name, 'pdf', new Set()) : 'gambar.pdf', { type: 'application/pdf' }) : null;
  const bagikan = async () => {
    const r = await shareFiles([pdf!], pdf!.name);
    if (r === 'gesture') toast('PDF sudah siap. Tekan Bagikan sekali lagi.', 'info');
    if (r === 'fail') toast('Tidak bisa membagikan dari perangkat ini. Unduh PDF saja.', 'err');
  };

  return (
    <div className="tb" ref={pasang}>
      <FileDrop id="g-file" accept="image/jpeg,image/png,image/webp" jenis="Gambar" sibuk={sibuk} ada={!!B.daftar.length} onFile={B.tambah} />
      <Galat>{B.pesan}</Galat>
      {B.daftar.length ? <FileList daftar={B.daftar} sibuk={sibuk} rinci={rinciGambar} onHapus={B.hapus} onHapusSemua={B.hapusSemua} onSusun={B.susun} /> : null}
      <PindahTool daftar={B.daftar} sibuk={sibuk} />
      {Object.entries(PILIHAN).map(([k, [judul, L]]) => (
        <fieldset key={k} className={k === 'ukuran' ? 'tb-gaya k4' : 'tb-gaya k3'} disabled={sibuk} hidden={k === 'arah' && opsi.ukuran === 'gambar'} onInput={() => { setOpsi(bacaOpsi(kotak.current!)); bersihkan(); }}>
          <legend>{judul}</legend>
          {L.map(([v, l]) => <label key={v}><input type="radio" name={`g-${k}`} value={v} defaultChecked={AWAL[k as keyof OpsiPdf] === v} /><span>{l}</span></label>)}
        </fieldset>
      ))}
      <p className="bk-i"><b>Resolusi tetap.</b> Foto JPG masuk apa adanya tanpa dikompres ulang. Data lokasi dan info kamera dibuang karena PDF biasanya dibagikan.</p>

      <Galat>{galat}</Galat>
      {maju ? <Progress maju={maju} onBatal={batal} /> : (
        <div className="tb-act">
          <button ref={utama} type="button" className="btn pri" disabled={!siap.length || B.memeriksa} onClick={() => void jalankan({ apa: 'pdf', files: siap.map((b) => b.file), opsi })}>
            <Icon name="file-up" /> Buat PDF{siap.length > 1 ? ` ${siap.length} Halaman` : ''}
          </button>
        </div>
      )}
      {H ? (
        <ResultPanel judul={pdf ? 'PDF siap' : 'Tidak ada gambar yang berhasil dimasukkan'} gagal={H.gagal}>
          {pdf ? (
            <>
              <p><b><bdi>{pdf.name}</bdi></b><br />{H.halaman} halaman, {ukuranFile(pdf.size)}</p>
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
