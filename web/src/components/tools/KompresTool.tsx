'use client';
/* Kompres Gambar: mode kualitas atau target ukuran. Pengompresannya di lib/tools/gambar/kompres-proses.ts lewat Worker. */
import Image from 'next/image';
import { useCallback, useRef, useState, useSyncExternalStore } from 'react';
import { BATAS_KOMPRES } from '@/lib/tools/gambar/batas';
import type { HasilKompres, OpsiKompres } from '@/lib/tools/gambar/kompres-proses';
import { ukuranPiksel } from '@/lib/tools/gambar/nama';
import { bacaTarget, type Mutu } from '@/lib/tools/gambar/target';
import { Icon } from '../Icon';
import { FileDrop, FileList, Galat, HasilGambar, PindahTool, Progress, periksaUntuk, rinciGambar, useBerkas, useKerja, usePekerja } from './berkas';

const PILIHAN = {
  cara: ['Cara', [['mutu', 'Kualitas'], ['target', 'Target ukuran']]],
  mutu: ['Kualitas', [['tinggi', 'Tinggi'], ['seimbang', 'Seimbang'], ['kecil', 'Kecil']]],
  target: ['Ukuran paling besar per gambar', [['100', '100 KB'], ['200', '200 KB'], ['500', '500 KB'], ['1000', '1 MB'], ['sendiri', 'Isi sendiri']]],
  format: ['Format hasil', [['tetap', 'Tetap'], ['jpg', 'JPG'], ['webp', 'WebP']]],
  tembus: ['Bagian transparan', [['biar', 'Biarkan sebagai PNG'], ['warna', 'Isi dengan warna']]],
} as const;
const AWAL = { cara: 'mutu', mutu: 'seimbang', target: '200', format: 'tetap', tembus: 'biar', isian: '', latar: '#ffffff' };
type Pilihan = typeof AWAL;
const PERIKSA = periksaUntuk('kompres');
/** Dibaca dari DOM: pengguna bisa memilih sebelum JavaScript siap. Bagian yang belum tampil memakai nilai lama. */
const baca = (el: HTMLElement, lama: Pilihan): Pilihan => ({
  ...lama,
  ...Object.fromEntries(Object.keys(PILIHAN).flatMap((k) => { const i = el.querySelector<HTMLInputElement>(`[name=p-${k}]:checked`); return i ? [[k, i.value]] : []; })),
  isian: el.querySelector<HTMLInputElement>('#p-isian')?.value ?? lama.isian,
  latar: el.querySelector<HTMLInputElement>('#p-latar')?.value ?? lama.latar,
});

const tetap = () => () => {};
let webp: boolean | undefined;
const bisaWebp = () => webp ??= document.createElement('canvas').toDataURL('image/webp').startsWith('data:image/webp');

/** Sebelum dan sesudah bertumpuk; garis pembaginya digeser lewat input range, jadi bisa dengan keyboard. */
function Banding({ asli, hasil }: { asli: File; hasil: HasilKompres }) {
  const [v, setV] = useState(50), [penuh, setPenuh] = useState(false);
  const [url, setUrl] = useState<string[]>([]);
  const pasang = useCallback(() => {
    const L = [asli, hasil.blob].map((b) => URL.createObjectURL(b));
    setUrl(L);
    return () => L.forEach((u) => URL.revokeObjectURL(u));
  }, [asli, hasil]);
  return (
    <div className="kp">
      <div ref={pasang} className={penuh ? 'kp-b kp-1' : 'kp-b'} style={{ '--v': v / 100, '--r': hasil.w / hasil.h } as React.CSSProperties}>
        {url.map((u, i) => <Image key={u} src={u} alt="" width={hasil.w} height={hasil.h} unoptimized className={i ? 'kp-s' : undefined} />)}
        <span aria-hidden="true">Sebelum</span><span aria-hidden="true">Sesudah</span><i aria-hidden="true" />
        <input type="range" min="0" max="100" value={v} onChange={(e) => setV(+e.target.value)} aria-label={`Bandingkan sebelum dan sesudah: ${hasil.asal}`} aria-valuetext={`Sebelum ${v} persen, sesudah ${100 - v} persen`} />
      </div>
      {hasil.kurang === undefined && !hasil.catatan.includes('Resolusi dikurangi')
        ? <button type="button" className="btn out" aria-pressed={penuh} onClick={() => setPenuh(!penuh)}>Ukuran asli</button> : null}
    </div>
  );
}

const persen = (h: HasilKompres) => Math.round(100 * (1 - h.blob.size / h.sebelum));

export function KompresTool() {
  const kotak = useRef<HTMLDivElement | null>(null);
  const [P, setP] = useState(AWAL);
  const [buka, setBuka] = useState<number | null>(null);
  const adaWebp = useSyncExternalStore(tetap, bisaWebp, () => false);
  const pekerja = usePekerja();
  const { maju, hasil: H, galat, utama, jalankan, batal, bersihkan } = useKerja<'kompres'>(pekerja);
  const B = useBerkas(pekerja, PERIKSA, bersihkan, undefined, BATAS_KOMPRES), isiAwal = B.kotak;
  const pasang = useCallback((el: HTMLDivElement | null) => {
    kotak.current = el;
    if (el) setP((l) => baca(el, l));
    isiAwal(el);
  }, [isiAwal]);

  const siap = B.daftar.filter((b) => b.info), sibuk = !!maju, transparan = P.format === 'jpg' && siap.some((b) => b.info!.transparan);
  const target = P.cara === 'target' ? (P.target === 'sendiri' ? bacaTarget(P.isian) : +P.target * 1000) : null, salah = P.cara === 'target' && !target;
  const sebutTarget = target === 1e6 ? '1 MB' : `${((target ?? 0) / 1000).toLocaleString('id-ID')} KB`;
  const mulai = (skala: Record<number, number> = {}) => {
    const opsi: OpsiKompres = { format: P.format as OpsiKompres['format'], mutu: P.mutu as Mutu, target, latar: P.tembus === 'warna' ? P.latar : null };
    setBuka(0);
    void jalankan({ apa: 'kompres', files: siap.map((b, i) => ({ name: b.name, file: b.file, skala: skala[i] })), opsi });
  };
  const kurang = H?.hasil.filter((h) => h.kurang) ?? [], bisa = kurang.filter((h) => h.kurang!.skala);
  const pilih = (k: keyof typeof PILIHAN, kelas: string) => {
    const [judul, L] = PILIHAN[k];
    return (
      <fieldset key={k} className={`tb-gaya ${kelas}`} disabled={sibuk}>
        <legend>{judul}</legend>
        {L.filter(([v]) => v !== 'webp' || adaWebp).map(([v, l]) => <label key={v}><input type="radio" name={`p-${k}`} value={v} defaultChecked={P[k] === v} /><span>{l}</span></label>)}
      </fieldset>
    );
  };

  return (
    <div className="tb" ref={pasang}>
      <FileDrop id="p-file" accept="image/jpeg,image/png,image/webp" jenis="Gambar" sibuk={sibuk} ada={!!B.daftar.length} batas="Maksimal 20 file, 50 MB per file, 100 MB total, dan 50 MP per gambar." onFile={B.tambah} />
      <Galat>{B.pesan}</Galat>
      {B.daftar.length ? <FileList daftar={B.daftar} sibuk={sibuk} rinci={rinciGambar} onHapus={B.hapus} onHapusSemua={B.hapusSemua} /> : null}
      <PindahTool daftar={B.daftar} sibuk={sibuk} />
      <div className="kp-o" onInput={() => { setP(baca(kotak.current!, P)); bersihkan(); }}>
        {pilih('cara', 'k2')}
        {P.cara === 'mutu' ? pilih('mutu', 'k3') : pilih('target', 'k5')}
        {P.cara === 'target' && P.target === 'sendiri' ? (
          <div className="gb-n">
            <label htmlFor="p-isian">Ukuran paling besar (KB)</label>
            <input id="p-isian" className="inp" inputMode="numeric" autoComplete="off" defaultValue={P.isian} disabled={sibuk} placeholder="Contoh: 300" aria-invalid={!!P.isian && salah} aria-describedby="p-isian-info" />
            <small id="p-isian-info" className={P.isian && salah ? 'bad' : undefined}>Isi angka 10 sampai 25.000. 200 KB berarti paling besar 200.000 byte.</small>
          </div>
        ) : null}
        {pilih('format', adaWebp ? 'k3' : 'k2')}
        {transparan ? pilih('tembus', 'k2') : null}
        {transparan && P.tembus === 'warna' ? <label className="bk-c" htmlFor="p-latar"><input id="p-latar" type="color" defaultValue={P.latar} disabled={sibuk} /> Warna latar untuk bagian transparan</label> : null}
      </div>
      <p className="bk-i"><b>Resolusi tetap.</b> {P.cara === 'mutu' && P.mutu === 'tinggi'
        ? 'PNG dirapikan tanpa mengubah satu piksel pun. JPG dan WebP dikompres ulang, jadi ada sedikit detail yang hilang.'
        : 'Mengompres berarti membuang sebagian detail. Simpan file aslinya, dan bandingkan hasilnya sebelum dipakai.'} Lokasi dan info kamera dibuang.</p>

      <Galat>{galat}</Galat>
      {maju ? <Progress maju={maju} onBatal={batal} /> : (
        <div className="tb-act">
          <button ref={utama} type="button" className="btn pri" disabled={!siap.length || B.memeriksa || salah} onClick={() => mulai()}>
            <Icon name="shrink" /> Kompres {siap.length > 1 ? `${siap.length} Gambar` : 'Gambar'}
          </button>
        </div>
      )}
      {H ? (
        <HasilGambar
          pekerja={pekerja} hasil={H.hasil} gagal={H.gagal} zipNama="gambar-kecil.zip"
          judul={H.hasil.length ? `${H.hasil.length} gambar selesai` : 'Tidak ada gambar yang berhasil dikompres'}
          isi={(h, i) => (
            <>
              {persen(h) > 0 ? <small className="kp-h">lebih kecil {persen(h)}%</small> : null}
              {h.kurang ? <small className="bad">Belum mencapai {sebutTarget}. Mengompres lebih jauh pada resolusi ini akan merusak gambarnya.</small> : null}
              {H.hasil.length > 1 ? <button type="button" className="kp-t" aria-expanded={buka === i} onClick={() => setBuka(buka === i ? null : i)}>Bandingkan<span className="sr"> {h.asal}</span></button> : null}
            </>
          )}
          bawah={(h, i) => (buka === i ? <Banding key={h.nama} asli={siap[h.no].file} hasil={h} /> : null)}
        >
          {kurang.length ? (
            <div className="wa-g">
              {bisa.length ? (
                <>
                  <p>Supaya mencapai {sebutTarget}, resolusinya perlu dikurangi. Ini pilihanmu; hasil di atas tetap pada resolusi asli.</p>
                  <ul>{bisa.map((h) => <li key={h.no}><bdi>{h.asal}</bdi>: {ukuranPiksel(h.w, h.h)} menjadi {ukuranPiksel(h.kurang!.w, h.kurang!.h)}</li>)}</ul>
                  <button type="button" className="btn out" onClick={() => mulai(Object.fromEntries(bisa.map((h) => [h.no, h.kurang!.skala!])))}><Icon name="shrink" /> Kurangi resolusi {bisa.length > 1 ? `${bisa.length} gambar` : ''}</button>
                </>
              ) : <p>Target {sebutTarget} terlalu kecil untuk gambar ini, bahkan bila resolusinya dikurangi. Pilih target yang lebih besar.</p>}
            </div>
          ) : null}
        </HasilGambar>
      ) : null}
    </div>
  );
}
