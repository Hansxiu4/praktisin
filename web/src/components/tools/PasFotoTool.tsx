'use client';
/* Pas Foto: satu foto siap cetak, atau lembar 4R dan A4 dengan garis potong. Latar dan wajah tidak pernah diubah. */
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';
import { saveBlob } from '@/lib/export/save';
import { BATAS } from '@/lib/tools/gambar/batas';
import { ukuranFile } from '@/lib/tools/gambar/nama';
import { DPI, dpiCetak, KERTAS, muatPenuh, susunLembar, type Jatah, type Kertas } from '@/lib/tools/gambar/pasfoto';
import { bacaBulat, bacaCm, bingkai, dalamRasio, potongRasio, UTUH, wilayah, type Bentuk } from '@/lib/tools/gambar/potong';
import type { HasilPasFoto } from '@/lib/tools/gambar/ukur-proses';
import { titipFoto } from '@/lib/tools/titipan';
import { Icon } from '../Icon';
import { FileDrop, FileList, Galat, PindahTool, Progress, periksaUntuk, ResultPanel, rinciGambar, useBerkas, useKerja, usePekerja } from './berkas';
import { EditorPotong, TungguPotong, useLihat } from './potong';

const PERIKSA = periksaUntuk('pasfoto'), SATU = { ...BATAS, file: 1 };
const UKURAN: [string, number, number][] = [['2x3', 2, 3], ['3x4', 3, 4], ['4x6', 4, 6]];
const cm = (w: number, h: number) => `${w.toLocaleString('id-ID')} x ${h.toLocaleString('id-ID')} cm`;
const AWAL = { hasil: 'satu', ukuran: '3x4', kertas: '4r' as Kertas, w: '3,5', h: '4,5', n: { '2x3': '4', '3x4': '4', '4x6': '0', sendiri: '0' } as Record<string, string> };

/** Oval wajah, garis mata, dan garis tengah. Hanya tampil di layar. */
const Bantu = () => (
  <svg viewBox="0 0 60 80" preserveAspectRatio="none" aria-hidden="true" data-bantu="">
    <g fill="none" stroke="#fff" strokeWidth="1.5" strokeDasharray="5 4" vectorEffect="non-scaling-stroke">
      <ellipse cx="30" cy="34" rx="15" ry="21" vectorEffect="non-scaling-stroke" /><path d="M30 6V74M12 33H48" strokeOpacity=".65" vectorEffect="non-scaling-stroke" />
    </g>
  </svg>
);

function Hasil({ H }: { H: HasilPasFoto }) {
  const router = useRouter(), [url, setUrl] = useState('');
  const pasang = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const u = URL.createObjectURL(H.lihat);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [H]);
  return (
    <ResultPanel judul={H.files.length > 1 ? 'Lembar pas foto siap' : 'Pas foto siap'} gagal={[]}>
      <div className="pf-l" ref={pasang}>{url ? <Image src={url} alt="Hasil pas foto" width={H.w} height={H.h} unoptimized /> : null}</div>
      <ul className="bk-l">
        {H.files.map((f, i) => (
          <li key={f.nama}>
            <div><b><bdi>{f.nama}</bdi></b><small>{f.ket}, {ukuranFile(f.blob.size)}</small></div>
            <button type="button" className={i ? 'btn out' : 'btn pri'} aria-label={`Unduh ${f.nama}`} onClick={() => saveBlob(f.nama, f.blob)}><Icon name="download" /> Unduh</button>
          </li>
        ))}
      </ul>
      <p>Saat mencetak, pilih ukuran sebenarnya (100%), bukan sesuaikan ke halaman.</p>
      <div className="tb-act"><button type="button" className="btn out" onClick={() => { titipFoto(new File([H.cv], 'pas-foto.jpg', { type: 'image/jpeg' })); router.push('/buat/cv/'); }}><Icon name="id-card" /> Pakai di CV</button></div>
    </ResultPanel>
  );
}

export function PasFotoTool() {
  const [P, setP] = useState(AWAL);
  const [E, setE] = useState<{ id: number; b: Bentuk }>({ id: -1, b: UTUH });
  const pekerja = usePekerja();
  const { maju, hasil: H, galat, utama, jalankan, batal, bersihkan } = useKerja<'pasfoto'>(pekerja);
  const B = useBerkas(pekerja, PERIKSA, bersihkan, undefined, SATU), isiAwal = B.kotak;
  const pasang = useCallback((el: HTMLDivElement | null) => {
    if (el) setP((l) => ({ ...l, hasil: el.querySelector<HTMLInputElement>('[name=f-hasil]:checked')?.value ?? l.hasil, ukuran: el.querySelector<HTMLInputElement>('[name=f-ukuran]:checked')?.value ?? l.ukuran }));
    isiAwal(el);
  }, [isiAwal]);

  const foto = B.daftar.find((b) => b.info), sibuk = !!maju, lembar = P.hasil === 'lembar';
  const L = useLihat(pekerja, foto?.file ?? null);
  const sw = bacaCm(P.w), sh = bacaCm(P.h), daftar: [string, number, number][] = [...UKURAN, ['sendiri', sw ?? 0, sh ?? 0]];
  const jatah: Jatah[] = daftar.map(([k, w, h]) => ({ w, h, n: lembar ? (/^\s*0*\s*$/.test(P.n[k]) ? 0 : bacaBulat(P.n[k], 150) ?? NaN) : +(P.ukuran === k) }));
  const pakaiSendiri = lembar ? jatah[3].n !== 0 : P.ukuran === 'sendiri';
  const salahCm = pakaiSendiri && (!sw || !sh), salahN = jatah.some((j) => Number.isNaN(j.n)), pakai = jatah.filter((j) => j.n > 0);
  const S = lembar && !salahCm && !salahN ? susunLembar(P.kertas, jatah.map((j) => (j.w ? j : { w: 1, h: 1, n: 0 }))) : null;
  const jumlah = S?.letak.length ?? 0;

  // potongan mengikuti ukuran yang paling lebar; yang lebih ramping dipotong sisinya dari sana
  const rasio = salahCm || !pakai.length ? 0.75 : Math.max(...pakai.map((j) => j.w / j.h));
  const mentah = foto && E.id === foto.id ? E.b : UTUH;
  const F = foto ? bingkai(foto.info!.w, foto.info!.h, mentah) : { w: 3, h: 4 };
  const bentuk: Bentuk = mentah.rasio === rasio ? mentah : { ...mentah, rasio, potong: mentah.rasio ? dalamRasio(mentah.potong, F.w, F.h, rasio) : potongRasio(F.w, F.h, rasio) };
  const W = foto ? wilayah(foto.info!.w, foto.info!.h, bentuk) : null;
  const kurang = W ? pakai.map((j) => ({ ...j, dpi: dpiCetak(Math.min(W.w, W.h * j.w / j.h), j.w) })).filter((j) => j.dpi < DPI) : [];

  const ganti = (x: Partial<typeof AWAL>) => { setP({ ...P, ...x }); bersihkan(); };
  const jumlahkan = (k: string, v: string) => ganti({ n: { ...P.n, [k]: v } });
  const siap = !!foto && !!pakai.length && !salahCm && !salahN && !S?.sisa;
  const galatN = salahN ? 'Isi jumlah dengan angka 0 sampai 150.' : S?.sisa ? `${S.sisa} foto tidak muat di lembar ${KERTAS[P.kertas].nama}. Kurangi jumlahnya.` : '';

  const isianCm = (
    <div className="uk">
      {(['w', 'h'] as const).map((s) => (
        <div key={s} className="gb-n">
          <label htmlFor={`f-${s}`}>{s === 'w' ? 'Lebar (cm)' : 'Tinggi (cm)'}</label>
          <input id={`f-${s}`} className="inp" inputMode="decimal" autoComplete="off" disabled={sibuk} value={P[s]} onInput={(e) => ganti({ [s]: e.currentTarget.value })} aria-invalid={!bacaCm(P[s])} aria-describedby="f-cm" />
        </div>
      ))}
      <small id="f-cm" className={!sw || !sh ? 'bad' : undefined}>Isi 1 sampai 20 cm, misalnya 3,5.</small>
    </div>
  );

  return (
    <div className="tb" ref={pasang}>
      <FileDrop id="f-file" satu accept="image/jpeg,image/png,image/webp" jenis="Foto" sibuk={sibuk} ada={!!B.daftar.length} batas="Satu foto JPG, PNG, atau WebP. Maksimal 25 MB dan 50 MP." onFile={B.tambah} />
      <Galat>{B.pesan}</Galat>
      {B.daftar.length ? <FileList daftar={B.daftar} sibuk={sibuk} rinci={rinciGambar} onHapus={B.hapus} onHapusSemua={B.hapusSemua} /> : null}
      <PindahTool daftar={B.daftar} sibuk={sibuk} />

      <fieldset className="tb-gaya k2" disabled={sibuk}>
        <legend>Yang dibuat</legend>
        {[['satu', 'Satu foto (JPG)'], ['lembar', 'Lembar cetak']].map(([v, l]) => <label key={v}><input type="radio" name="f-hasil" value={v} checked={P.hasil === v} onChange={() => ganti({ hasil: v })} /><span>{l}</span></label>)}
      </fieldset>
      {lembar ? (
        <>
          <fieldset className="tb-gaya k2" disabled={sibuk}>
            <legend>Kertas</legend>
            {(Object.keys(KERTAS) as Kertas[]).map((k) => <label key={k}><input type="radio" name="f-kertas" value={k} checked={P.kertas === k} onChange={() => ganti({ kertas: k })} /><span>{KERTAS[k].nama}</span></label>)}
          </fieldset>
          <div className="pf" role="group" aria-label="Jumlah foto per ukuran">
            {daftar.map(([k, w, h], i) => (
              <div key={k}>
                <label htmlFor={`f-n-${k}`}>{k === 'sendiri' ? 'Ukuran sendiri' : cm(w, h)}</label>
                <span>
                  <input id={`f-n-${k}`} className="inp" inputMode="numeric" autoComplete="off" disabled={sibuk} value={P.n[k]} onInput={(e) => jumlahkan(k, e.currentTarget.value)} aria-invalid={Number.isNaN(jatah[i].n)} aria-describedby="f-muat" />
                  <button type="button" className="btn out" aria-label={`Isi penuh dengan ${k === 'sendiri' ? 'ukuran sendiri' : cm(w, h)}`} disabled={sibuk || !w || !h || salahN} onClick={() => jumlahkan(k, String(muatPenuh(P.kertas, jatah.map((j) => (j.w && j.h ? j : { w: 1, h: 1, n: 0 })), i)))}>Isi penuh</button>
                </span>
              </div>
            ))}
          </div>
          {isianCm}
          <p id="f-muat" className={`pt-u${galatN ? ' bad' : ''}`} role="status">{galatN || (jumlah ? <><b>{jumlah} foto</b> di satu lembar {KERTAS[P.kertas].nama}, dengan garis potong.</> : 'Isi jumlah minimal satu foto.')}</p>
        </>
      ) : (
        <>
          <fieldset className="tb-gaya k4" disabled={sibuk}>
            <legend>Ukuran foto</legend>
            {daftar.map(([k, w, h]) => <label key={k}><input type="radio" name="f-ukuran" value={k} checked={P.ukuran === k} onChange={() => ganti({ ukuran: k })} /><span>{k === 'sendiri' ? 'Ukuran sendiri' : cm(w, h)}</span></label>)}
          </fieldset>
          {P.ukuran === 'sendiri' ? isianCm : null}
        </>
      )}

      {foto ? (L?.galat ? <Galat>{L.galat}</Galat> : L ? <EditorPotong L={L} bentuk={bentuk} sibuk={sibuk} onUbah={(b) => { setE({ id: foto.id, b }); bersihkan(); }} bantu={<Bantu />} /> : <TungguPotong w={foto.info!.w} h={foto.info!.h} />) : null}
      {foto ? <p className="wa-n">Paskan wajah di dalam oval. Garis bantu ini hanya tampil di layar dan tidak ikut tercetak.</p> : null}
      {kurang.length ? <p className="wa-g">Resolusi foto kurang untuk {kurang.map((j) => `${cm(j.w, j.h)} (sekitar ${j.dpi} dpi)`).join(', ')}. Cetakan yang tajam butuh 300 dpi. Pakai foto yang lebih besar, atau perluas potongannya.</p> : null}
      <p className="bk-i"><b>Fotomu tetap apa adanya.</b> Latar, wajah, dan pencahayaan tidak diubah. Foto disimpan ulang sebagai JPG, dan info lokasinya dibuang.</p>

      <Galat>{galat}</Galat>
      {maju ? <Progress maju={maju} onBatal={batal} /> : (
        <div className="tb-act">
          <button ref={utama} type="button" className="btn pri" disabled={!siap || B.memeriksa} onClick={() => void jalankan({ apa: 'pasfoto', files: [foto!.file], opsi: { bentuk, ukuran: jatah.filter((j) => j.n > 0), kertas: lembar ? P.kertas : null } })}>
            <Icon name="square-user-round" /> {lembar ? 'Buat Lembar' : 'Buat Pas Foto'}
          </button>
        </div>
      )}
      {H ? <Hasil H={H} /> : null}
    </div>
  );
}
