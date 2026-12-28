'use client';
/* Ubah Ukuran Gambar: banyak gambar untuk ukuran saja; satu gambar juga bisa diputar, diluruskan, dan dipotong. */
import { useCallback, useRef, useState } from 'react';
import { BATAS } from '@/lib/tools/gambar/batas';
import { ukuranPiksel } from '@/lib/tools/gambar/nama';
import { adaUbahan, bacaBulat, bingkai, potongRasio, ukuranHasil, UTUH, wilayah, type Bentuk, type Ukuran } from '@/lib/tools/gambar/potong';
import { Icon } from '../Icon';
import { FileDrop, FileList, Galat, HasilGambar, PindahTool, Progress, periksaUntuk, rinciGambar, useBerkas, useKerja, usePekerja } from './berkas';
import { EditorPotong, TungguPotong, useLihat } from './potong';

const PERIKSA = periksaUntuk('ukur');
const RASIO: [string, string, number | null][] = [['bebas', 'Bebas', null], ['1', '1:1', 1], ['45', '4:5', 4 / 5], ['169', '16:9', 16 / 9], ['916', '9:16', 9 / 16]];
const PERSEN = [['25', '25%'], ['50', '50%'], ['75', '75%'], ['sendiri', 'Isi sendiri']];
const MAKS_SISI = 30000, MAKS_PERSEN = 500;
const AWAL = { cara: 'piksel', w: '', h: '', akhir: 'w' as 'w' | 'h', kunci: true, persen: '50', isian: '' };
type Pilihan = typeof AWAL;

/** null: ada isian yang salah. */
const bacaUkuran = (P: Pilihan): Ukuran | null => {
  if (P.cara === 'persen') { const p = P.persen === 'sendiri' ? bacaBulat(P.isian, MAKS_PERSEN) : +P.persen; return p ? { cara: 'persen', p } : null; }
  const w = P.w && (!P.kunci || P.akhir === 'w') ? bacaBulat(P.w, MAKS_SISI) : undefined, h = P.h && (!P.kunci || P.akhir === 'h') ? bacaBulat(P.h, MAKS_SISI) : undefined;
  return w === null || h === null ? null : { cara: 'piksel', w: w ?? null, h: h ?? null, kunci: P.kunci };
};

export function UbahUkuranTool() {
  const [P, setP] = useState(AWAL);
  const [E, setE] = useState<{ id: number; b: Bentuk; rasio: string }>({ id: -1, b: UTUH, rasio: 'bebas' });
  const kotak = useRef<HTMLDivElement | null>(null);
  const pekerja = usePekerja();
  const { maju, hasil: H, galat, utama, jalankan, batal, bersihkan } = useKerja<'ukur'>(pekerja);
  const B = useBerkas(pekerja, PERIKSA, bersihkan), isiAwal = B.kotak;
  const pasang = useCallback((el: HTMLDivElement | null) => {
    kotak.current = el;
    // yang diketik atau dipilih sebelum JavaScript siap
    if (el) setP((l) => ({ ...l, cara: el.querySelector<HTMLInputElement>('[name=u-cara]:checked')?.value ?? l.cara, w: el.querySelector<HTMLInputElement>('#u-w')?.value ?? l.w, h: el.querySelector<HTMLInputElement>('#u-h')?.value ?? l.h }));
    isiAwal(el);
  }, [isiAwal]);

  const siap = B.daftar.filter((b) => b.info), sibuk = !!maju, satu = B.daftar.length === 1 && siap.length === 1 ? siap[0] : null;
  const L = useLihat(pekerja, satu?.file ?? null);
  const bentuk = satu && E.id === satu.id ? E.b : UTUH, rasio = satu && E.id === satu.id ? E.rasio : 'bebas';
  const U = bacaUkuran(P);
  const akhir = siap.map((b) => { const r = wilayah(b.info!.w, b.info!.h, satu ? bentuk : UTUH), [w, h] = U ? ukuranHasil(r.w, r.h, U) : [r.w, r.h]; return { r, w, h, naik: w > r.w || h > r.h }; });
  const naik = akhir.filter((a) => a.naik).length, terlalu = akhir.filter((a) => a.w * a.h > BATAS.piksel).length;
  const berubah = !!U && (akhir.some((a) => a.w !== a.r.w || a.h !== a.r.h) || adaUbahan(bentuk));

  /** Dengan rasio terkunci dan satu gambar, sisi yang tidak diketik ikut dihitung. */
  const tampil = (s: 'w' | 'h') => (P.kunci && P.akhir !== s ? (satu && U && (P.w || P.h) && P[P.akhir] ? String(akhir[0][s]) : '') : P[s]);
  const ganti = (x: Partial<Pilihan>) => { setP({ ...P, ...x }); bersihkan(); };
  const ketik = (s: 'w' | 'h') => (e: React.FormEvent<HTMLInputElement>) => ganti({ [s]: e.currentTarget.value, akhir: s, ...(P.kunci ? { [s === 'w' ? 'h' : 'w']: '' } : {}) });
  const ubahBentuk = (b: Bentuk, r = rasio) => { setE({ id: satu!.id, b, rasio: r }); bersihkan(); };
  const pilihRasio = (v: string) => {
    const r = RASIO.find((x) => x[0] === v)![2], F = bingkai(satu!.info!.w, satu!.info!.h, bentuk);
    ubahBentuk({ ...bentuk, rasio: r, potong: r ? potongRasio(F.w, F.h, r) : bentuk.potong }, v);
  };
  const salahPiksel = P.cara === 'piksel' && !U;

  return (
    <div className="tb" ref={pasang}>
      <FileDrop id="u-file" accept="image/jpeg,image/png,image/webp" jenis="Gambar" sibuk={sibuk} ada={!!B.daftar.length} onFile={B.tambah} />
      <Galat>{B.pesan}</Galat>
      {B.daftar.length ? <FileList daftar={B.daftar} sibuk={sibuk} rinci={rinciGambar} onHapus={B.hapus} onHapusSemua={B.hapusSemua} /> : null}
      <PindahTool daftar={B.daftar} sibuk={sibuk} />

      {satu ? (
        <>
          <fieldset className="tb-gaya k5" disabled={sibuk}>
            <legend>Potong</legend>
            {RASIO.map(([v, l]) => <label key={v}><input type="radio" name="u-rasio" value={v} checked={rasio === v} onChange={() => pilihRasio(v)} /><span>{l}</span></label>)}
          </fieldset>
          {L?.galat ? <Galat>{L.galat}</Galat> : L ? <EditorPotong L={L} bentuk={bentuk} sibuk={sibuk} onUbah={ubahBentuk} /> : <TungguPotong w={satu.info!.w} h={satu.info!.h} />}
        </>
      ) : siap.length > 1 ? <p className="bk-i">Ukuran di bawah berlaku untuk semua gambar. Untuk memotong, memutar, atau meluruskan, pilih satu gambar saja.</p> : null}

      <fieldset className="tb-gaya k2" disabled={sibuk}>
        <legend>Ukuran hasil</legend>
        {[['piksel', 'Piksel'], ['persen', 'Persen']].map(([v, l]) => <label key={v}><input type="radio" name="u-cara" value={v} checked={P.cara === v} onChange={() => ganti({ cara: v })} /><span>{l}</span></label>)}
      </fieldset>
      {P.cara === 'piksel' ? (
        <div className="uk">
          {(['w', 'h'] as const).map((s) => (
            <div key={s} className="gb-n">
              <label htmlFor={`u-${s}`}>{s === 'w' ? 'Lebar (px)' : 'Tinggi (px)'}</label>
              <input id={`u-${s}`} className="inp" inputMode="numeric" autoComplete="off" disabled={sibuk} value={tampil(s)} onInput={ketik(s)} placeholder={P.kunci && P[s === 'w' ? 'h' : 'w'] ? 'Otomatis' : satu ? String(akhir[0].r[s]) : 'Contoh: 1200'} aria-invalid={salahPiksel && !!P[s] && !bacaBulat(P[s], MAKS_SISI)} aria-describedby="u-info" />
            </div>
          ))}
          <label className="tg"><input type="checkbox" checked={P.kunci} disabled={sibuk} onChange={(e) => ganti({ kunci: e.target.checked, w: tampil('w'), h: tampil('h') })} /> Kunci rasio</label>
          <small id="u-info" className={salahPiksel ? 'bad' : undefined}>{salahPiksel ? `Isi angka bulat 1 sampai ${MAKS_SISI.toLocaleString('id-ID')}.` : P.kunci ? 'Isi salah satu sisi; sisi lainnya mengikuti. Kosongkan bila hanya ingin memotong atau memutar.' : 'Tanpa kunci, gambar bisa tampak gepeng.'}</small>
        </div>
      ) : (
        <>
          <fieldset className="tb-gaya k4" disabled={sibuk}>
            <legend>Persen dari ukuran sekarang</legend>
            {PERSEN.map(([v, l]) => <label key={v}><input type="radio" name="u-persen" value={v} checked={P.persen === v} onChange={() => ganti({ persen: v })} /><span>{l}</span></label>)}
          </fieldset>
          {P.persen === 'sendiri' ? (
            <div className="gb-n">
              <label htmlFor="u-isian">Persen</label>
              <input id="u-isian" className="inp" inputMode="numeric" autoComplete="off" disabled={sibuk} value={P.isian} onInput={(e) => ganti({ isian: e.currentTarget.value })} placeholder="Contoh: 60" aria-invalid={!!P.isian && !U} aria-describedby="u-isian-info" />
              <small id="u-isian-info" className={P.isian && !U ? 'bad' : undefined}>Isi angka 1 sampai {MAKS_PERSEN}.</small>
            </div>
          ) : null}
        </>
      )}
      {siap.length ? (
        <p className="pt-u" id="u-hasil">
          {satu ? <>Hasil: <b>{ukuranPiksel(akhir[0].w, akhir[0].h)}</b>, dari {ukuranPiksel(satu.info!.w, satu.info!.h)}.</> : `${siap.length} gambar akan diubah.`}
        </p>
      ) : null}
      {terlalu ? <Galat>{`${satu ? 'Hasilnya' : `${terlalu} hasil`} akan melebihi 50 MP. Pilih ukuran yang lebih kecil.`}</Galat>
        : naik ? <p className="wa-g">{satu ? 'Ukuran ini' : `Untuk ${naik} gambar, ukuran ini`} melebihi aslinya. Gambar menjadi lebih besar, tetapi detailnya tidak bertambah dan bisa tampak buram.</p> : null}
      <p className="bk-i"><b>Format tetap sama.</b> JPG dan WebP disimpan ulang pada kualitas tinggi, jadi ada sedikit detail yang hilang. Lokasi dan info kamera dibuang.</p>

      <Galat>{galat}</Galat>
      {maju ? <Progress maju={maju} onBatal={batal} /> : (
        <div className="tb-act">
          <button ref={utama} type="button" className="btn pri" disabled={!siap.length || B.memeriksa || !berubah || !!terlalu} onClick={() => void jalankan({ apa: 'ukur', files: siap.map((b) => b.file), opsi: { bentuk, ukuran: U! } })}>
            <Icon name="scaling" /> Ubah {siap.length > 1 ? `${siap.length} Gambar` : 'Gambar'}
          </button>
        </div>
      )}
      {H ? <HasilGambar pekerja={pekerja} hasil={H.hasil} gagal={H.gagal} zipNama="gambar-ukuran-baru.zip" judul={H.hasil.length ? `${H.hasil.length} gambar selesai` : 'Tidak ada gambar yang berhasil diubah'} /> : null}
    </div>
  );
}
