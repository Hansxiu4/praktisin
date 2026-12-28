'use client';
/* PDF ke Gambar: tiap halaman menjadi satu JPG atau PNG. Digambar pdf.js di halaman ini (lib/tools/atur/ke-gambar.ts). */
import { useCallback, useEffect, useRef, useState } from 'react';
import { bacaRentang } from '@/lib/tools/gabung/halaman';
import { ukuranPiksel } from '@/lib/tools/gambar/nama';
import type { Gagal } from '@/lib/tools/gambar/proses';
import { Icon } from '../Icon';
import { useToast } from '../Toaster';
import { useTenang } from './bersama';
import { Galat, Progress, usePekerja, type Maju } from './berkas';
import { DaftarHasil, PilihPdf, useSatuPdf, type FileHasil } from './pdf';

const DPI = [['150', '150 dpi', 'Layar dan WhatsApp'], ['300', '300 dpi', 'Cetak'], ['600', '600 dpi', 'Detail kecil, file besar']];

export function PdfGambarTool() {
  const toast = useToast(), pekerja = usePekerja();
  const [jenis, setJenis] = useState<'jpg' | 'png'>('jpg'), [dpi, setDpi] = useState('150'), [rentang, setRentang] = useState('');
  const [maju, setMaju] = useState<Maju | null>(null), [H, setH] = useState<{ hasil: FileHasil[]; gagal: Gagal[] } | null>(null), [galat, setGalat] = useState('');
  const henti = useRef<AbortController | null>(null), utama = useRef<HTMLButtonElement>(null);
  const [kembali, setKembali] = useState(0);
  useEffect(() => { if (kembali) utama.current?.focus(); }, [kembali]);
  useEffect(() => () => henti.current?.abort(), []);
  const bersihkan = useCallback(() => { henti.current?.abort(); setH(null); setGalat(''); }, []);
  const { kotak, ...D } = useSatuPdf(pekerja, bersihkan), F = D.siap, sibuk = !!maju;
  const R = F ? bacaRentang(rentang, F.halaman) : { halaman: [], galat: '' }, [tenang, tetapkan] = useTenang(R.galat), salah = R.galat && tenang;

  const buat = async () => {
    const c = henti.current = new AbortController(), L = R.halaman, hasil: FileHasil[] = [], gagal: Gagal[] = [];
    setH(null);
    setGalat('');
    setMaju({ n: 0, total: L.length, nama: '' });
    let K: import('@/lib/tools/atur/ke-gambar').KeGambar | undefined;
    try {
      const [{ KeGambar, namaHalaman }, { GalatFile }, { dasarNama }] = await Promise.all([import('@/lib/tools/atur/ke-gambar'), import('@/lib/tools/gambar/jenis'), import('@/lib/tools/gambar/nama')]);
      K = new KeGambar(F!.isi, { jenis, dpi: +dpi });
      const dasar = dasarNama(F!.nama);
      for (const [i, n] of L.entries()) {
        setMaju({ n: i, total: L.length, nama: `Halaman ${n + 1}` });
        try {
          const g = await K.halaman(n, c.signal);
          hasil.push({ nama: namaHalaman(dasar, n, F!.halaman, jenis), blob: g.blob, ket: ukuranPiksel(g.w, g.h), catatan: g.catatan });
        } catch (e) {
          if (c.signal.aborted || !(e instanceof GalatFile)) throw e;
          gagal.push({ nama: `Halaman ${n + 1}`, pesan: e.message });
        }
      }
      if (!c.signal.aborted) setH({ hasil, gagal });
    } catch (e) {
      if (c.signal.aborted) toast('Dibatalkan. Tidak ada hasil yang disimpan.', 'info');
      else setGalat((e as Error).message || 'Perangkat kehabisan memori. Pilih halaman lebih sedikit atau dpi yang lebih kecil.');
      setKembali((x) => x + 1);
    }
    K?.tutup();
    setMaju(null);
  };

  return (
    <div className="tb" ref={kotak}>
      <PilihPdf id="pg-file" D={D} pekerja={pekerja} sibuk={sibuk} onUbah={bersihkan} />
      {F && F.halaman > 1 ? (
        <div className="gb-i">
          <label htmlFor="pg-hal">Halaman yang diambil</label>
          <input id="pg-hal" className="inp" type="text" autoComplete="off" placeholder="Semua, atau 1-3, 5" value={rentang} disabled={sibuk} aria-invalid={!!salah || undefined} aria-describedby="pg-hal-p" onChange={(e) => { setRentang(e.target.value); bersihkan(); }} onBlur={() => tetapkan(R.galat)} />
          <small id="pg-hal-p" role="status" className={salah ? 'bad' : undefined}>{salah ? R.galat : R.galat ? '' : `${R.halaman.length} halaman dipakai`}</small>
        </div>
      ) : null}
      <fieldset className="tb-gaya k2" disabled={sibuk}>
        <legend>Format</legend>
        {([['jpg', 'JPG'], ['png', 'PNG']] as const).map(([v, l]) => <label key={v}><input type="radio" name="pg-jenis" value={v} checked={jenis === v} onChange={() => { setJenis(v); bersihkan(); }} /><span>{l}</span></label>)}
      </fieldset>
      <fieldset className="tb-gaya k3 pg-d" disabled={sibuk}>
        <legend>Ketajaman</legend>
        {DPI.map(([v, l, k]) => <label key={v}><input type="radio" name="pg-dpi" value={v} checked={dpi === v} onChange={() => { setDpi(v); bersihkan(); }} /><span>{l}<small>{k}</small></span></label>)}
      </fieldset>
      <p className="bk-i"><b>JPG lebih kecil, PNG lebih tajam untuk teks.</b> Teks di dalam gambar tidak bisa dipilih atau dicari lagi, jadi simpan PDF aslinya.</p>

      <Galat>{galat}</Galat>
      {maju ? <><Progress maju={maju} onBatal={() => henti.current?.abort()} /><p className="gb-t">Biarkan tab ini tetap tampil. Browser menjeda prosesnya saat kamu pindah tab.</p></> : (
        <div className="tb-act"><button ref={utama} type="button" className="btn pri" disabled={!F || !!R.galat} onClick={() => void buat()}><Icon name="images" /> Ubah{F && R.halaman.length > 1 ? ` ${R.halaman.length} Halaman` : ' ke Gambar'}</button></div>
      )}
      {H ? <DaftarHasil pekerja={pekerja} hasil={H.hasil} gagal={H.gagal} judul={H.hasil.length ? `${H.hasil.length} gambar siap` : 'Tidak ada halaman yang berhasil diubah'} zipNama={`${F?.nama.replace(/\.pdf$/i, '') ?? 'pdf'}-${jenis}.zip`} /> : null}
    </div>
  );
}
