'use client';
/* Sertifikat Massal: daftar nama dari tempelan, CSV, atau Excel, dipasangkan dengan sertifikat di editor. Pemeriksaan memakai
   lib/tools/massal/susun.ts yang dimuat saat daftarnya ada; hasilnya dibuat di Worker. Daftar hidup di memori selama tab terbuka,
   supaya tetap ada setelah pengguna mengubah sertifikat di editor. */
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { DocState } from '@/lib/documents/types';
import { BATAS_TABEL } from '@/lib/tools/gambar/batas';
import { Batal, type Pekerja } from '@/lib/tools/gambar/klien';
import type { CaraMassal } from '@/lib/tools/massal/buat';
import type { Baris, Susunan } from '@/lib/tools/massal/susun';
import { EDITOR, TANPA, terkaPeta, URUT, type InfoTabel, type Peta } from '@/lib/tools/massal/tabel';
import { Wadah } from '@/lib/tools/wadah';
import { Icon } from '../Icon';
import { FileDrop, FileList, Galat, Progress, useBerkas, useKerja, usePekerja } from './berkas';
import { DaftarHasil } from './pdf';

type Mesin = typeof import('@/lib/tools/massal/susun');
const wadah = new Wadah<InfoTabel>(), ingat = { teks: '', cara: 'tempel' };
const cek = (p: Pekerja, file: File): Promise<InfoTabel> => p.minta({ apa: 'bacaTabel', file });
const EDIT = '/buat/sertifikat/';

function DaftarBaris({ judul, L, awas }: { judul: string; L: Baris[]; awas?: boolean }) {
  return (
    <section className={awas ? 'sm-m awas' : 'sm-m'}>
      <h3>{judul}</h3>
      <ul tabIndex={0} aria-label={judul}>{L.map((b) => <li key={b.baris}><b>Baris {b.baris}{b.nama ? <>: <bdi>{b.nama.length > 80 ? b.nama.slice(0, 78) + '...' : b.nama}</bdi></> : ''}</b><span>{b.pesan.join(' ')}</span></li>)}</ul>
    </section>
  );
}

/** `basi`: isian sudah berubah dan belum selesai dibaca ulang. */
function Lanjut({ pekerja, tabel, basi, K }: { pekerja: Pekerja; tabel: InfoTabel; basi: boolean; K: ReturnType<typeof useKerja<'massal'>> }) {
  const { maju, hasil: H, galat, utama, jalankan, batal, bersihkan } = K, sibuk = !!maju;
  const [M, setM] = useState<{ m: Mesin; S: DocState } | null>(null), [gagalMuat, setGagalMuat] = useState(false);
  const [judul, setJudul] = useState(tabel.judul), [peta, setPeta] = useState<Peta>(() => terkaPeta(tabel));
  // persetujuan hanya berlaku untuk daftar yang dilihat saat dicentang
  const [lewatiR, setLewati] = useState<Susunan | null>(null), [yakinR, setYakin] = useState<Susunan | null>(null), [contoh, setContoh] = useState(false);
  const [cara, setCara] = useState<CaraMassal>('pdf'), [tampil, setTampil] = useState(0);
  useEffect(() => {
    let pasang = true;
    import('@/lib/tools/massal/susun').then(async (m) => { await m.whenReady('sertifikat'); if (pasang) setM({ m, S: m.getState('sertifikat') }); }).catch(() => { if (pasang) setGagalMuat(true); });
    return () => { pasang = false; };
  }, []);
  const R = useMemo(() => M && M.m.susun(tabel, judul, peta, M.S), [M, tabel, judul, peta]);
  const lewati = !!R && lewatiR === R, yakin = !!R && yakinR === R;
  const panjang = useMemo(() => (R?.orang ?? []).reduce((a, o, i, L) => (o.name.length > L[a].name.length ? i : a), 0), [R]);
  const pilihan = R ? [...new Set([0, 1, 2, 3, 4, panjang])].filter((i) => i < R.orang.length) : [], kini = pilihan.includes(tampil) ? tampil : 0;
  const svg = useMemo(() => (M && R?.orang[kini] && !R.umum.length ? M.m.lihat(M.S, R.orang[kini]) : ''), [M, R, kini]);

  const ganti = (x: Partial<Peta>) => { setPeta({ ...peta, ...x }); bersihkan(); };
  const kolom = tabel.sel[0].map((_, k) => {
    const isi = tabel.sel[judul ? 1 : 0]?.[k] ?? '', s = judul && tabel.sel[0][k] ? tabel.sel[0][k] : `Kolom ${k + 1}${isi ? ` (${isi})` : ''}`;
    return <option key={k} value={k}>{s.length > 40 ? s.slice(0, 38) + '...' : s}</option>;
  });
  const pilih = (id: string, l: string, v: number, ke: (n: number) => void, lain: [number, string][]) => (
    <div><label htmlFor={id}>{l}</label><select id={id} className="inp" value={v} disabled={sibuk} onChange={(e) => ke(+e.target.value)}>{lain.map(([n, s]) => <option key={n} value={n}>{s}</option>)}{kolom}</select></div>
  );
  if (gagalMuat) return <Galat>Pemeriksa sertifikat gagal dimuat. Periksa koneksi internetmu, lalu muat ulang halaman ini.</Galat>;
  if (!M || !R) return <p className="bk-i" role="status">Menyiapkan sertifikat...</p>;
  const info = M.m.ringkas(M.S), urut = M.m.bisaUrut(M.S), n = R.orang.length;
  const kurang = [R.umum.length && 'lengkapi sertifikat di editor', R.contoh.length && !contoh && 'ganti data contoh', R.buruk.length && !lewati && 'perbaiki atau lewati baris bermasalah', R.tanya.length && !yakin && 'periksa baris yang perlu dipastikan'].filter(Boolean);
  const centang = (id: string, v: boolean, ke: (b: boolean) => void, teks: string) => <label className="tg" htmlFor={id}><input id={id} type="checkbox" checked={v} disabled={sibuk} onChange={(e) => { ke(e.target.checked); bersihkan(); }} /> {teks}</label>;
  return (
    <>
      <section className="sm-b" aria-labelledby="sm-k">
        <h2 id="sm-k">Cocokkan kolom</h2>
        {tabel.sel.length > 1 ? centang('sm-judul', judul, setJudul, 'Baris pertama adalah judul kolom') : null}
        <div className="sm-g">
          {pilih('sm-nama', 'Nama penerima', peta.nama, (v) => ganti({ nama: v }), [])}
          {pilih('sm-nomor', 'Nomor sertifikat', peta.nomor, (v) => ganti({ nomor: v }), [[URUT, urut ? `Urut dari ${info.nomor}` : 'Urut (nomor di editor belum ada)'], [TANPA, 'Tanpa nomor']])}
          {pilih('sm-sebagai', 'Diberikan sebagai', peta.sebagai, (v) => ganti({ sebagai: v }), [[EDITOR, 'Sama untuk semua (dari editor)']])}
          {pilih('sm-ket', 'Keterangan per orang', peta.ket, (v) => ganti({ ket: v }), [[EDITOR, 'Sama untuk semua (dari editor)']])}
        </div>
        {R.awal.length ? (
          <div className="sm-t" tabIndex={0} role="region" aria-label="Lima baris pertama">
            <table><caption>{R.awal.length < 5 ? 'Isi daftar' : 'Lima baris pertama'}</caption><thead><tr><th scope="col">Baris</th><th scope="col">Nama</th><th scope="col">Nomor</th>{peta.sebagai >= 0 ? <th scope="col">Sebagai</th> : null}{peta.ket >= 0 ? <th scope="col">Keterangan</th> : null}</tr></thead>
              <tbody>{R.awal.map((o) => <tr key={o.baris}><td>{o.baris}</td><td>{o.name || '(kosong)'}</td><td>{o.no}</td>{peta.sebagai >= 0 ? <td>{o.as}</td> : null}{peta.ket >= 0 ? <td>{o.desc}</td> : null}</tr>)}</tbody></table>
          </div>
        ) : null}
      </section>

      <p className="bk-i" role="status"><b>{n} sertifikat siap.</b> {R.buruk.length ? `${R.buruk.length} baris bermasalah. ` : ''}{R.tanya.length ? `${R.tanya.length} baris perlu dipastikan.` : ''}{!R.buruk.length && !R.tanya.length ? 'Tidak ada baris bermasalah.' : ''}</p>
      {R.buruk.length ? <><DaftarBaris awas judul={`${R.buruk.length} baris tidak bisa dibuat`} L={R.buruk} />{centang('sm-lewati', lewati, (b) => setLewati(b ? R : null), `Lewati ${R.buruk.length} baris ini`)}</> : null}
      {R.tanya.length ? <><DaftarBaris judul={`${R.tanya.length} baris perlu dipastikan`} L={R.tanya} />{centang('sm-yakin', yakin, (b) => setYakin(b ? R : null), 'Sudah saya periksa, tetap buat')}</> : null}

      <section className="sm-b" aria-labelledby="sm-s">
        <h2 id="sm-s">Sertifikat yang dipakai</h2>
        <p>Template {info.template}, judul “{info.judul}”{info.biz ? <>, dari <bdi>{info.biz}</bdi></> : ''}. Judul, tanggal, logo, dan tanda tangan mengikuti Editor Sertifikat; daftar namamu tetap ada saat kamu kembali ke sini.</p>
        {R.umum.length ? <div className="bk-e"><Icon name="circle-alert" /><span><b>Perlu dilengkapi di editor.</b> {R.umum.join(' ')}</span></div> : null}
        {R.contoh.length ? <><div className="q-awas"><Icon name="circle-alert" /><span><b>Masih ada data contoh:</b> {R.contoh.join(', ')}. Ganti dulu di editor supaya tidak ikut tercetak.</span></div>{centang('sm-contoh', contoh, setContoh, 'Tetap pakai data contoh')}</> : null}
        <div className="tb-act"><Link className="btn out" href={EDIT}><Icon name="pen-line" /> Ubah di Editor Sertifikat</Link></div>
        {svg ? (
          <>
            <div className="gb-n"><label htmlFor="sm-lihat">Pratinjau untuk</label><select id="sm-lihat" className="inp" value={kini} onChange={(e) => setTampil(+e.target.value)}>{pilihan.map((i) => <option key={i} value={i}>{R.orang[i].name}{i === panjang ? ' (nama terpanjang)' : ''}</option>)}</select></div>
            <div className="sheet land sm-p" role="img" aria-label={`Pratinjau sertifikat ${R.orang[kini].name}`} dangerouslySetInnerHTML={{ __html: svg }} />
          </>
        ) : null}
      </section>

      <fieldset className="tb-gaya k2" disabled={sibuk}>
        <legend>Hasil</legend>
        {([['pdf', 'Satu PDF', 'Satu halaman per orang, untuk dicetak'], ['zip', 'ZIP', 'Satu PDF per orang, untuk dibagikan']] as const).map(([v, l, k]) => <label key={v}><input type="radio" name="sm-cara" value={v} checked={cara === v} onChange={() => { setCara(v); bersihkan(); }} /><span>{l}<small>{k}</small></span></label>)}
      </fieldset>
      <Galat>{galat}</Galat>
      {maju ? <Progress maju={maju} satuan="sertifikat" onBatal={batal} /> : (
        <div className="tb-act"><button ref={utama} type="button" className="btn pri" disabled={!n || !!kurang.length || basi} aria-describedby="sm-kurang" onClick={() => void jalankan({ apa: 'massal', S: M.S, orang: R.orang, cara }, n)}><Icon name="award" /> Buat {n} Sertifikat</button></div>
      )}
      <p id="sm-kurang" className="sm-k">{kurang.length ? `Sebelum membuat: ${kurang.join(', ')}.` : ''}</p>
      {H ? (
        <DaftarHasil pekerja={pekerja} hasil={[{ nama: `Sertifikat ${H.jumlah} orang.${cara}`, blob: H.blob, ket: cara === 'pdf' ? `${H.jumlah} halaman` : `${H.jumlah} PDF` }]} judul={`${H.jumlah} sertifikat siap`} zipNama="">
          <p>Buka hasilnya dan periksa beberapa nama sebelum mencetak atau membagikan.</p>
        </DaftarHasil>
      ) : null}
    </>
  );
}

export function SertifikatMassalTool() {
  const pekerja = usePekerja(), K = useKerja<'massal'>(pekerja), { bersihkan } = K, sibuk = !!K.maju;
  const [cara, setCara] = useState(ingat.cara), [teks, setTeks] = useState(ingat.teks);
  const [tempel, setTempel] = useState<{ teks: string; tabel?: InfoTabel; galat?: string } | null>(null);
  const { kotak, ...B } = useBerkas<InfoTabel>(pekerja, cek, bersihkan, wadah, BATAS_TABEL), b = B.daftar[0];
  // isian yang diketik sebelum JavaScript siap
  const area = useCallback((el: HTMLTextAreaElement | null) => { if (el && el.value !== ingat.teks) { ingat.teks = el.value; setTeks(el.value); } }, []);
  useEffect(() => {
    if (!teks.trim()) return;
    let pasang = true;
    const t = setTimeout(() => pekerja.minta({ apa: 'bacaTempel', teks }).then((tabel) => { if (pasang) setTempel({ teks, tabel }); }, (e: Error) => { if (pasang && !(e instanceof Batal)) setTempel({ teks, galat: e.message }); }), 300);
    return () => { pasang = false; clearTimeout(t); };
  }, [pekerja, teks]);
  const T = cara === 'tempel' ? (teks.trim() ? tempel : null) : null, tabel = cara === 'tempel' ? T?.tabel : b?.info && !b.galat ? b.info : undefined;
  return (
    <div className="tb" ref={cara === 'file' ? kotak : undefined}>
      <fieldset className="tb-gaya k2" disabled={sibuk}>
        <legend>Daftar nama</legend>
        {[['tempel', 'Tempel daftar'], ['file', 'File CSV atau Excel']].map(([v, l]) => <label key={v}><input type="radio" name="sm-asal" value={v} checked={cara === v} onChange={() => { ingat.cara = v; setCara(v); bersihkan(); }} /><span>{l}</span></label>)}
      </fieldset>
      {cara === 'tempel' ? (
        <div className="tb-in">
          <label htmlFor="sm-teks">Nama penerima, satu per baris</label>
          <textarea id="sm-teks" ref={area} className="inp" rows={8} spellCheck={false} autoComplete="off" disabled={sibuk} defaultValue={teks} aria-describedby="sm-teks-i" placeholder={'Contoh:\nAni Lestari\nBudi Santoso, S.Pd.'} onInput={(e) => { ingat.teks = e.currentTarget.value; setTeks(e.currentTarget.value); bersihkan(); }} />
          <p id="sm-teks-i">Bisa juga menempel beberapa kolom sekaligus dari Excel atau Google Sheets. Maksimal 500 baris.</p>
          <Galat>{T?.galat ?? ''}</Galat>
        </div>
      ) : (
        <>
          <FileDrop id="sm-file" satu accept=".csv,.xlsx,.txt,.tsv,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" jenis="CSV atau Excel" sibuk={sibuk} ada={!!b} batas="Satu file .xlsx atau .csv, maksimal 500 baris dan 5 MB. Yang dibaca lembar pertama yang berisi." onFile={B.tambah} />
          <Galat>{B.pesan}</Galat>
          {b ? <FileList daftar={B.daftar} sibuk={sibuk} rinci={(i) => `, ${i.sel.length - (i.judul ? 1 : 0)} baris`} onHapus={B.hapus} onHapusSemua={B.hapusSemua} /> : null}
        </>
      )}
      {tabel ? <Lanjut key={cara === 'tempel' ? `t${tabel.sel[0].length}${tabel.judul}` : `f${b.id}`} pekerja={pekerja} tabel={tabel} basi={cara === 'tempel' && T?.teks !== teks} K={K} /> : null}
    </div>
  );
}
