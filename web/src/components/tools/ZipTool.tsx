'use client';
/* Buat dan buka ZIP. Isi ZIP dibaca di Worker; file di dalamnya hanya dibuka saat diunduh. */
import { useCallback, useDeferredValue, useState } from 'react';
import { saveBlob } from '@/lib/export/save';
import { BATAS_BUKA_ZIP, BATAS_ZIP } from '@/lib/tools/gambar/batas';
import { GalatFile } from '@/lib/tools/gambar/jenis';
import { Batal, type Pekerja } from '@/lib/tools/gambar/klien';
import { bersihkanNama, ukuranFile } from '@/lib/tools/gambar/nama';
import type { Entri } from '@/lib/tools/zip/zip';
import { bahaya } from '@/lib/tools/zip/nama';
import { Icon } from '../Icon';
import { useToast } from '../Toaster';
import { Isian } from './bersama';
import { FileDrop, FileList, Galat, Progress, useBerkas, useKerja, usePekerja } from './berkas';
import { DaftarHasil } from './pdf';

interface InfoBuat { catatan: string[] }
interface InfoBuka { catatan: string[]; isi: Entri[] }
/** Folder yang diseret terlihat seperti file, tetapi tidak bisa dibaca. */
const cekBuat = async (_: Pekerja, file: File): Promise<InfoBuat> => {
  await file.slice(0, 1).arrayBuffer().catch(() => { throw new GalatFile('Tidak bisa dibaca. Folder belum bisa dimasukkan; pilih file di dalamnya.'); });
  return { catatan: file.size ? [] : ['File ini kosong (0 byte).'] };
};
const cekBuka = async (p: Pekerja, file: File): Promise<InfoBuka> => ({ catatan: [], isi: await p.minta({ apa: 'bukaZip', file }) });

function Buat() {
  const pekerja = usePekerja();
  const { maju, hasil: H, galat, utama, jalankan, batal, bersihkan } = useKerja<'buatZip'>(pekerja);
  const { kotak, ...B } = useBerkas<InfoBuat>(pekerja, cekBuat, bersihkan, undefined, BATAS_ZIP);
  const [nama, setNama] = useState('');
  const L = B.daftar.filter((b) => b.info && !b.galat), sibuk = !!maju, tidak = B.daftar.filter((b) => b.galat);
  return (
    <div className="tb" ref={kotak}>
      <FileDrop id="zp-buat" accept="" jenis="untuk ZIP" sibuk={sibuk} ada={!!B.daftar.length} batas="Semua jenis file. Maksimal 100 file, 200 MB per file, dan 500 MB total." onFile={B.tambah} />
      <Galat>{B.pesan}</Galat>
      {B.daftar.length ? <FileList daftar={B.daftar} sibuk={sibuk} rinci={() => ''} onHapus={B.hapus} onHapusSemua={B.hapusSemua} /> : null}
      <div className="gb-n">
        <label htmlFor="zp-nama">Nama ZIP</label>
        <Isian id="zp-nama" className="inp" type="text" autoComplete="off" placeholder="berkas" value={nama} disabled={sibuk} onIsi={(v) => setNama(v)} />
      </div>
      <Galat>{galat}</Galat>
      {maju ? <Progress maju={maju} onBatal={batal} /> : (
        <div className="tb-act"><button ref={utama} type="button" className="btn pri" disabled={!L.length || B.memeriksa} onClick={() => void jalankan({ apa: 'buatZip', files: L.map((b) => ({ name: b.name, file: b.file, waktu: b.file.lastModified })) })}><Icon name="file-archive" /> Buat ZIP{L.length > 1 ? ` dari ${L.length} File` : ''}</button></div>
      )}
      {H ? (
        <DaftarHasil pekerja={pekerja} hasil={[{ nama: `${bersihkanNama(nama, /\.zip$/i) || 'berkas'}.zip`, blob: H.blob, ket: `${H.jumlah} file, semula ${ukuranFile(H.asal)}` }]} gagal={tidak.map((b) => ({ nama: b.name, pesan: b.galat! }))} judul="ZIP siap" zipNama="">
          {H.blob.size > H.asal * 0.95 ? <p>Ukurannya hampir sama karena isinya sudah padat, seperti foto, video, dan PDF. ZIP tetap berguna untuk mengirim semuanya sekaligus.</p> : null}
        </DaftarHasil>
      ) : null}
    </div>
  );
}

const SEKALI = 100;
function Isi({ pekerja, file, L }: { pekerja: Pekerja; file: File; L: Entri[] }) {
  const toast = useToast();
  const [cari, setCari] = useState(''), [tampil, setTampil] = useState(SEKALI), [ambil, setAmbil] = useState<Entri | null>(null), [galat, setGalat] = useState<{ nama: string; pesan: string } | null>(null);
  const kata = useDeferredValue(cari.trim().toLowerCase()), C = kata ? L.filter((x) => x.nama.toLowerCase().includes(kata)) : L;
  const berbahaya = L.filter((x) => bahaya(x.nama)).length, berubah = L.filter((x) => x.berubah).length;
  const unduh = async (x: Entri) => {
    if (ambil) return;
    setAmbil(x);
    setGalat(null);
    try {
      saveBlob(x.nama.split('/').pop()!, await pekerja.minta({ apa: 'ambilZip', file, entri: x }));
      toast('File diunduh.');
    } catch (e) {
      if (!(e instanceof Batal)) setGalat({ nama: x.nama, pesan: (e as Error).message });
    }
    setAmbil(null);
  };
  return (
    <section className="zp" aria-labelledby="zp-h">
      <h2 id="zp-h">{L.length.toLocaleString('id-ID')} file di dalam ZIP</h2>
      <p>{ukuranFile(L.reduce((s, x) => s + x.ukuran, 0))} setelah dibuka. Unduh yang kamu perlukan saja.</p>
      {berbahaya ? <p className="q-awas"><Icon name="circle-alert" /><span><b>{berbahaya} file bisa menjalankan program.</b> Tandanya ada di baris file itu. Praktisin tidak memeriksa virus, jadi jangan membukanya bila kamu ragu dengan pengirimnya.</span></p> : null}
      {berubah ? <p className="bk-i"><b>{berubah} nama dibersihkan.</b> Nama aslinya menunjuk ke luar folder atau memakai karakter terlarang.</p> : null}
      {L.length > 10 ? <div className="gb-n"><label htmlFor="zp-cari">Cari nama file</label><Isian id="zp-cari" className="inp" type="search" autoComplete="off" value={cari} onIsi={(v) => { setCari(v); setTampil(SEKALI); }} /><small role="status">{kata ? `${C.length.toLocaleString('id-ID')} file cocok` : ''}</small></div> : null}
      {galat ? <Galat>{`${galat.nama}: ${galat.pesan}`}</Galat> : null}
      <ul className="bk-l">
        {C.slice(0, tampil).map((x, i) => {
          const b = bahaya(x.nama), di = x.nama.lastIndexOf('/');
          return (
            <li key={`${x.di}-${i}`}>
              <div><b><bdi>{x.nama.slice(di + 1)}</bdi></b><small>{ukuranFile(x.ukuran)}{di > 0 ? <>, di folder <bdi>{x.nama.slice(0, di)}</bdi></> : null}</small>{b ? <small className="bad">{b}</small> : null}</div>
              <button type="button" className="btn out" aria-busy={ambil === x || undefined} aria-disabled={!!ambil || undefined} aria-label={`Unduh ${x.nama}`} onClick={() => void unduh(x)}><Icon name="download" /> {ambil === x ? 'Membuka...' : 'Unduh'}</button>
            </li>
          );
        })}
      </ul>
      {C.length > tampil ? <div className="tb-act"><button type="button" className="btn out" onClick={() => setTampil(tampil + SEKALI)}>Tampilkan {Math.min(SEKALI, C.length - tampil)} file lagi</button></div> : null}
    </section>
  );
}

const DIAM = () => {};
function Buka() {
  const pekerja = usePekerja();
  const { kotak, ...B } = useBerkas<InfoBuka>(pekerja, cekBuka, DIAM, undefined, BATAS_BUKA_ZIP), b = B.daftar[0];
  return (
    <div className="tb" ref={kotak}>
      <FileDrop id="zp-buka" satu accept=".zip,application/zip,application/x-zip-compressed" jenis="ZIP" sibuk={false} ada={!!b} batas="Satu ZIP, maksimal 500 MB dan 2 GB setelah dibuka. ZIP bersandi dan RAR belum didukung." onFile={B.tambah} />
      <Galat>{B.pesan}</Galat>
      {b ? <FileList daftar={B.daftar} sibuk={false} rinci={(i) => `, ${i.isi.length.toLocaleString('id-ID')} file`} onHapus={B.hapus} onHapusSemua={B.hapusSemua} /> : null}
      {b?.info && !b.galat ? <Isi key={b.id} pekerja={pekerja} file={b.file} L={b.info.isi} /> : null}
    </div>
  );
}

export function ZipTool() {
  const [cara, setCara] = useState('buat');
  const pasang = useCallback((el: HTMLFieldSetElement | null) => { const v = el?.querySelector<HTMLInputElement>(':checked')?.value; if (v) setCara(v); }, []);
  return (
    <div className="zp-w">
      <fieldset className="tb-gaya k2" ref={pasang}>
        <legend>Yang ingin dilakukan</legend>
        {[['buat', 'Buat ZIP'], ['buka', 'Buka ZIP']].map(([v, l]) => <label key={v}><input type="radio" name="zp-cara" value={v} checked={cara === v} onChange={() => setCara(v)} /><span>{l}</span></label>)}
      </fieldset>
      {cara === 'buat' ? <Buat key="buat" /> : <Buka key="buka" />}
    </div>
  );
}
