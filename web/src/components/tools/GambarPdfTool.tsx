'use client';
/* Gambar ke PDF: urutan file, kertas, arah, dan margin. Pembuatannya di lib/tools/gambar/pdf.ts lewat Worker. */
import { useCallback, useRef, useState } from 'react';
import { namaHasil } from '@/lib/tools/gambar/nama';
import type { OpsiPdf } from '@/lib/tools/gambar/pdf';
import { Icon } from '../Icon';
import { FileDrop, FileList, Galat, HasilPdf, PindahTool, Progress, periksaUntuk, rinciGambar, useBerkas, useKerja, usePekerja } from './berkas';

const PILIHAN = {
  ukuran: ['Ukuran halaman', [['a4', 'A4'], ['f4', 'F4'], ['letter', 'Letter'], ['gambar', 'Ikuti gambar']]],
  arah: ['Arah halaman', [['otomatis', 'Otomatis'], ['tegak', 'Tegak'], ['mendatar', 'Mendatar']]],
  margin: ['Margin', [['tanpa', 'Tanpa'], ['kecil', 'Kecil'], ['normal', 'Normal']]],
} as const;
const PERIKSA = periksaUntuk('pdf');
const AWAL: OpsiPdf = { ukuran: 'a4', arah: 'otomatis', margin: 'kecil' };
const bacaOpsi = (el: HTMLElement) => Object.fromEntries(Object.keys(PILIHAN).map((k) => [k, el.querySelector<HTMLInputElement>(`[name=g-${k}]:checked`)!.value])) as unknown as OpsiPdf;

export function GambarPdfTool() {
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
      {H ? <HasilPdf hasil={H} nama={siap.length === 1 ? namaHasil(siap[0].name, 'pdf', new Set()) : 'gambar.pdf'} /> : null}
    </div>
  );
}
