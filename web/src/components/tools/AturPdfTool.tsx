'use client';
/* Atur PDF: putar, hapus, urutkan, dan pisah halaman. Yang diubah hanya susunannya; halamannya disalin utuh di Worker. */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Penampil } from '@/lib/tools/atur/penampil';
import { awal, bagiRentang, bagiSatuan, bagiTiap, hapusHal, mulai, pindahHal, putarHal, riwayat, type Hal, type Riwayat } from '@/lib/tools/atur/halaman';
import { bacaBulat } from '@/lib/tools/gambar/potong';
import { Icon, type IconKey } from '../Icon';
import { useTenang } from './bersama';
import { Galat, Progress, useKerja, usePekerja } from './berkas';
import { DaftarHasil, Lukisan, PilihPdf, usePenampil, useSatuPdf } from './pdf';

const CARA = [['satu', 'Satu PDF'], ['pilih', 'Halaman terpilih'], ['rentang', 'Per rentang'], ['tiap', 'Tiap beberapa halaman'], ['lembar', 'Satu file per halaman']];
const KOSONG: ReadonlySet<number> = new Set();
interface Kini { L: Hal[]; pilih: ReadonlySet<number>; setPilih: (p: ReadonlySet<number>) => void; pindah: (ke: number, p: ReadonlySet<number>) => void }

interface PropKartu { P?: Penampil; h: Hal; i: number; terpilih: boolean; sibuk: boolean; bawa: boolean; tuju: boolean; onPilih: (n: number, i: number, rentang: boolean) => void; onSeret: (apa: 'mulai' | 'atas' | 'jatuh' | 'selesai', n: number, i: number) => void }
const Kartu = memo(function Kartu({ P, h, i, terpilih, sibuk, bawa, tuju, onPilih, onSeret }: PropKartu) {
  const pindah = h.n !== i;
  return (
    <li
      draggable={!sibuk || undefined} className={[bawa && 'bk-bawa', tuju && 'ap-tuju'].filter(Boolean).join(' ') || undefined}
      onDragStart={(e) => { onSeret('mulai', h.n, i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', `Halaman ${h.n + 1}`); }}
      onDragOver={(e) => { if (!e.dataTransfer.types.includes('Files')) { e.preventDefault(); onSeret('atas', h.n, i); } }}
      onDrop={(e) => { if (!e.dataTransfer.types.includes('Files')) { e.preventDefault(); onSeret('jatuh', h.n, i); } }}
      onDragEnd={() => onSeret('selesai', h.n, i)}
    >
      <label>
        <input type="checkbox" checked={terpilih} disabled={sibuk} aria-label={`Urutan ${i + 1}, halaman asal ${h.n + 1}${h.putar ? `, diputar ${h.putar} derajat` : ''}`} onChange={(e) => onPilih(h.n, i, (e.nativeEvent as MouseEvent).shiftKey)} />
        <Lukisan P={P} n={h.n} putar={h.putar} />
        <span className="ap-n"><b>{i + 1}</b>{pindah ? <small>asal {h.n + 1}</small> : null}</span>
      </label>
    </li>
  );
});

function Alat({ icon, ket, mati, balik, onClick }: { icon: IconKey; ket: string; mati: boolean; balik?: boolean; onClick: () => void }) {
  return <button type="button" className={balik ? 'ap-b' : undefined} aria-disabled={mati} title={ket} onClick={() => { if (!mati) onClick(); }}><Icon name={icon} /><span>{ket}</span></button>;
}

export function AturPdfTool() {
  const pekerja = usePekerja();
  const { maju, hasil: H, galat, utama, jalankan, batal, bersihkan } = useKerja<'aturPdf'>(pekerja);
  const { kotak, ...D } = useSatuPdf(pekerja, bersihkan), F = D.siap, sibuk = !!maju;
  const [E, setE] = useState<{ id: number; r: Riwayat<Hal[]>; pilih: ReadonlySet<number> } | null>(null);
  const [cara, setCara] = useState('satu'), [rentang, setRentang] = useState(''), [tiap, setTiap] = useState('1'), [ucap, setUcap] = useState(''), [urutan, setUrutan] = useState('');
  const [bawa, setBawa] = useState<number | null>(null), [tuju, setTuju] = useState<number | null>(null);
  const akhir = useRef(-1), seret = useRef<number | null>(null);
  const S = usePenampil(F?.isi ?? null);

  const id = F?.id ?? -1, jumlah = F?.halaman ?? 0;
  const mula = useMemo(() => mulai(awal(jumlah)), [jumlah]);
  const milik = E?.id === id ? E : null, r = milik?.r ?? mula, L = r.kini, pilih = milik?.pilih ?? KOSONG;
  const letak = useMemo(() => L.flatMap((h, i) => (pilih.has(h.n) ? [i] : [])), [L, pilih]);

  const simpan = (r2: Riwayat<Hal[]>, p: ReadonlySet<number> = pilih, kata = '') => {
    const ada = new Set(r2.kini.map((h) => h.n));
    setE({ id, r: r2, pilih: new Set([...p].filter((n) => ada.has(n))) });
    setUcap(kata);
    bersihkan();
  };
  const ubah = (M: Hal[], kata: string, p = pilih) => simpan(riwayat.ubah(r, M), p, kata);
  const pindah = (ke: number, p: ReadonlySet<number> = pilih) => {
    const M = pindahHal(L, p, ke);
    if (M.every((h, i) => h === L[i])) return;
    ubah(M, `${p.size} halaman dipindah ke urutan ${M.findIndex((h) => p.has(h.n)) + 1}.`);
  };
  const keUrutan = () => {
    const u = bacaBulat(urutan, L.length);
    if (!u) { setUcap(`Tulis urutan 1 sampai ${L.length}.`); return; }
    // urutan yang ditulis adalah letak akhir halaman terpilih yang pertama
    const sisa = L.filter((h) => !pilih.has(h.n)), di = Math.min(u - 1, sisa.length);
    pindah(di < sisa.length ? L.indexOf(sisa[di]) : L.length);
  };

  const setPilih = (p: ReadonlySet<number>) => { setE({ id, r, pilih: p }); if (cara === 'pilih') bersihkan(); };

  // kartu memakai fungsi yang tetap, supaya mencentang satu halaman tidak menggambar ulang ribuan kartu
  const kini = useRef<Kini | null>(null);
  useEffect(() => { kini.current = { L, pilih, setPilih, pindah }; });
  const onPilih = useCallback((n: number, i: number, rentangnya: boolean) => {
    const { L: M, pilih: p, setPilih: pasangPilih } = kini.current!, baru = new Set(p), pasang = !p.has(n), dari = rentangnya && akhir.current >= 0 ? akhir.current : i;
    for (let k = Math.min(dari, i); k <= Math.max(dari, i) && k < M.length; k++) { if (pasang) baru.add(M[k].n); else baru.delete(M[k].n); }
    akhir.current = i;
    pasangPilih(baru);
  }, []);
  const onSeret = useCallback((apa: 'mulai' | 'atas' | 'jatuh' | 'selesai', n: number, i: number) => {
    const K = kini.current!;
    if (apa === 'mulai') { seret.current = n; setBawa(n); }
    else if (apa === 'atas') setTuju(i);
    else if (apa === 'jatuh' && seret.current !== null) {
      const b = seret.current, p = K.pilih.has(b) ? K.pilih : new Set([b]), dari = K.L.findIndex((h) => h.n === b);
      K.pindah(i > dari ? i + 1 : i, p);
    }
    if (apa === 'jatuh' || apa === 'selesai') { seret.current = null; setBawa(null); setTuju(null); }
  }, []);

  const terpilih = L.filter((h) => pilih.has(h.n)), R = cara === 'rentang' ? bagiRentang(L, rentang) : null, T = cara === 'tiap' ? bacaBulat(tiap, 2000) : 1;
  const bagian = !F ? [] : cara === 'pilih' ? (terpilih.length ? [terpilih] : []) : cara === 'rentang' ? R!.bagian : cara === 'tiap' ? (T ? bagiTiap(L, T) : []) : cara === 'lembar' ? bagiSatuan(L) : [L];
  const [tenang, tetapkan] = useTenang(R?.galat ?? '');
  const diubah = L.length !== jumlah || L.some((h, i) => h.n !== i || h.putar);
  const kurang = !F ? '' : cara === 'pilih' && !terpilih.length ? 'Pilih dulu halamannya di atas.' : cara === 'tiap' && !T ? 'Isi jumlah halaman, mulai dari 1.' : cara === 'satu' && !diubah ? 'Belum ada yang diubah.' : '';
  const kosong = !pilih.size || sibuk, semua = pilih.size === L.length;

  return (
    <div className="tb" ref={kotak}>
      <PilihPdf id="ap-file" D={D} pekerja={pekerja} sibuk={sibuk} onUbah={bersihkan} />
      {F ? (
        <>
          {S?.galat ? <Galat>{`${S.galat} Halamannya tetap bisa diatur tanpa gambar.`}</Galat> : null}
          <section className="ap" aria-label="Susunan halaman" onKeyDown={(e) => {
            if (!(e.ctrlKey || e.metaKey) || sibuk || (e.target as HTMLElement).matches('[type=text]')) return;
            const t = e.key.toLowerCase(), apa = t === 'z' ? (e.shiftKey ? 'ulang' : 'urung') : t === 'y' ? 'ulang' : null;
            if (!apa) return;
            e.preventDefault();
            simpan(riwayat[apa](r), pilih, apa === 'urung' ? 'Diurungkan.' : 'Diulangi.');
          }}>
            <div className="ap-t" role="group" aria-label="Alat halaman">
              <Alat icon="list-checks" ket={semua ? 'Batal pilih' : 'Pilih semua'} mati={sibuk} onClick={() => setPilih(semua ? KOSONG : new Set(L.map((h) => h.n)))} />
              <Alat icon="rotate-ccw" ket="Putar kiri" mati={kosong} onClick={() => ubah(putarHal(L, pilih, 270), `${pilih.size} halaman diputar ke kiri.`)} />
              <Alat icon="rotate-cw" ket="Putar kanan" mati={kosong} onClick={() => ubah(putarHal(L, pilih, 90), `${pilih.size} halaman diputar ke kanan.`)} />
              <Alat icon="arrow-left" ket="Ke depan" mati={kosong || letak.every((x, i) => x === i)} onClick={() => pindah(Math.max(0, letak[0] - 1))} />
              <Alat icon="arrow-right" ket="Ke belakang" mati={kosong || letak.every((x, i) => x === L.length - letak.length + i)} onClick={() => pindah(Math.min(L.length, letak[letak.length - 1] + 2))} />
              <Alat icon="trash-2" ket="Hapus" mati={kosong || semua} onClick={() => ubah(hapusHal(L, pilih), `${pilih.size} halaman dihapus. Tekan Urungkan untuk mengembalikan.`, KOSONG)} />
              <Alat icon="undo-2" ket="Urungkan" mati={!r.lalu.length || sibuk} onClick={() => simpan(riwayat.urung(r), pilih, 'Diurungkan.')} />
              <Alat icon="redo-2" ket="Ulangi" mati={!r.nanti.length || sibuk} onClick={() => simpan(riwayat.ulang(r), pilih, 'Diulangi.')} />
            </div>
            <div className="ap-u">
              <p><b>{L.length} halaman</b>{pilih.size ? `, ${pilih.size} dipilih` : '. Ketuk halaman untuk memilihnya.'}</p>
              {pilih.size && pilih.size < L.length ? (
                <div>
                  <label htmlFor="ap-ke">Pindahkan ke urutan</label>
                  <input id="ap-ke" className="inp" type="text" inputMode="numeric" autoComplete="off" value={urutan} disabled={sibuk} onChange={(e) => setUrutan(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); keUrutan(); } }} />
                  <button type="button" className="btn out" disabled={sibuk} onClick={keUrutan}>Pindah</button>
                </div>
              ) : null}
            </div>
            <ul key={id} className="ap-g">
              {L.map((h, i) => <Kartu key={h.n} P={S?.P} h={h} i={i} terpilih={pilih.has(h.n)} sibuk={sibuk} bawa={bawa === h.n} tuju={tuju === i && bawa !== null && bawa !== h.n} onPilih={onPilih} onSeret={onSeret} />)}
            </ul>
            <p className="ap-s" role="status">{ucap}</p>
          </section>

          <fieldset className="tb-gaya ap-c" disabled={sibuk}>
            <legend>Simpan sebagai</legend>
            {CARA.map(([v, l]) => <label key={v}><input type="radio" name="ap-cara" value={v} checked={cara === v} onChange={() => { setCara(v); bersihkan(); }} /><span>{l}</span></label>)}
          </fieldset>
          {cara === 'rentang' ? (
            <div className="gb-i">
              <label htmlFor="ap-rentang">Halaman untuk tiap file, menurut urutan di atas</label>
              <input id="ap-rentang" className="inp" type="text" autoComplete="off" placeholder="1-3, 4-6" value={rentang} disabled={sibuk} aria-invalid={!!(R!.galat && tenang) || undefined} aria-describedby="ap-rentang-p" onChange={(e) => { setRentang(e.target.value); bersihkan(); }} onBlur={() => tetapkan(R!.galat)} />
              <small id="ap-rentang-p" role="status" className={rentang && R!.galat && tenang ? 'bad' : undefined}>{R!.galat ? (tenang || !rentang ? R!.galat : '') : `Menjadi ${bagian.length} file`}</small>
            </div>
          ) : null}
          {cara === 'tiap' ? (
            <div className="gb-i">
              <label htmlFor="ap-tiap">Jumlah halaman per file</label>
              <input id="ap-tiap" className="inp" type="text" inputMode="numeric" autoComplete="off" value={tiap} disabled={sibuk} onChange={(e) => { setTiap(e.target.value); bersihkan(); }} />
              <small role="status">{T ? `Menjadi ${bagian.length} file` : ''}</small>
            </div>
          ) : null}
          {F.bersandi ? <p className="bk-i"><b>Hasilnya tidak bersandi.</b> PDF aslinya memakai sandi, tetapi siapa pun bisa membuka hasil dari sini.</p> : null}
        </>
      ) : null}
      <p className="bk-i"><b>Isi halaman tidak dikompres ulang.</b> Teks tetap bisa dicari dan gambar tetap tajam. Daftar isi (bookmark) di PDF asli tidak ikut.</p>

      <Galat>{galat}</Galat>
      {maju ? <Progress maju={maju} onBatal={batal} /> : (
        <div className="tb-act">
          <button ref={utama} type="button" className="btn pri" disabled={!F || !bagian.length || !!kurang} aria-describedby="ap-kurang" onClick={() => void jalankan({ apa: 'aturPdf', files: [{ name: F!.nama, isi: F!.isi }], bagian }, bagian.length)}>
            <Icon name="layout-grid" /> {bagian.length > 1 ? `Buat ${bagian.length} PDF` : 'Buat PDF'}
          </button>
          <small id="ap-kurang" className="gb-k">{kurang}</small>
        </div>
      )}
      {H ? <DaftarHasil pekerja={pekerja} judul={H.length > 1 ? `${H.length} PDF siap` : 'PDF siap'} zipNama={`${F?.nama.replace(/\.pdf$/i, '') ?? 'pdf'}-terpisah.zip`} hasil={H.map((h) => ({ nama: h.nama, blob: h.blob, ket: `${h.halaman} halaman` }))} /> : null}
    </div>
  );
}
