'use client';
/* Nomor halaman dan watermark PDF. Pratinjaunya dibuat mesin yang sama dengan hasilnya, dari satu halaman yang sedang dilihat. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { bacaBulat } from '@/lib/tools/gambar/potong';
import { contohFormat, FORMAT, hurufAsing, MAKS_MULAI, MAKS_TANDA, tulisNomor, WARNA, type OpsiCap, type OpsiNomor, type OpsiTanda, type Posisi, type Ukuran } from '@/lib/tools/nomor/teks';
import { Icon } from '../Icon';
import { Isian, useTenang } from './bersama';
import { Galat, Progress, useKerja, usePekerja } from './berkas';
import { DaftarHasil, Lukisan, PilihPdf, usePenampil, useSatuPdf } from './pdf';

const POSISI: [Posisi, string][] = [['atas-kiri', 'Kiri atas'], ['atas-tengah', 'Tengah atas'], ['atas-kanan', 'Kanan atas'], ['bawah-kiri', 'Kiri bawah'], ['bawah-tengah', 'Tengah bawah'], ['bawah-kanan', 'Kanan bawah']];
const UKURAN: [Ukuran, string][] = [['kecil', 'Kecil'], ['sedang', 'Sedang'], ['besar', 'Besar']];
const LETAK: [OpsiTanda['letak'], string][] = [['miring', 'Miring di tengah'], ['mendatar', 'Mendatar'], ['berulang', 'Berulang']];
const NOMOR: OpsiNomor = { posisi: 'bawah-tengah', format: 'angka', mulai: 1, lewati: false, ukuran: 'sedang', warna: '#111827' };
const TANDA: OpsiTanda = { teks: 'SALINAN', letak: 'miring', ukuran: 'sedang', warna: '#64748B', pekat: 0.3 };

function Pilih<T extends string>({ nama, judul, L, nilai, kelas = 'k3', sibuk, onPilih }: { nama: string; judul: string; L: [T, string][]; nilai: T; kelas?: string; sibuk: boolean; onPilih: (v: T) => void }) {
  return (
    <fieldset className={`tb-gaya ${kelas}`} disabled={sibuk}>
      <legend>{judul}</legend>
      {L.map(([v, l]) => <label key={v}><input type="radio" name={nama} value={v} checked={nilai === v} onChange={() => onPilih(v)} /><span>{l}</span></label>)}
    </fieldset>
  );
}
function Warna({ nama, nilai, sibuk, onPilih }: { nama: string; nilai: string; sibuk: boolean; onPilih: (v: string) => void }) {
  return (
    <fieldset className="tb-gaya k2 nw-w" disabled={sibuk}>
      <legend>Warna</legend>
      {WARNA.map(([v, l]) => <label key={v}><input type="radio" name={nama} value={v} checked={nilai === v} onChange={() => onPilih(v)} /><span><i style={{ background: v }} />{l}</span></label>)}
    </fieldset>
  );
}

export function NomorTool() {
  const pekerja = usePekerja(), intip = usePekerja();
  const { maju, hasil: H, galat, utama, jalankan, batal, bersihkan } = useKerja<'capPdf'>(pekerja);
  const [ke, setKe] = useState(0);
  const mulaiLagi = useCallback(() => { setKe(0); bersihkan(); }, [bersihkan]);
  const { kotak, ...D } = useSatuPdf(pekerja, mulaiLagi), F = D.siap, sibuk = !!maju;
  const [apa, setApa] = useState('nomor'), [N, setN] = useState(NOMOR), [T, setT] = useState(TANDA), [mulai, setMulai] = useState('1');
  const [isi, setIsi] = useState('teks'), [logo, setLogo] = useState<File | null>(null);
  const ubahN = (x: Partial<OpsiNomor>) => { setN((l) => ({ ...l, ...x })); bersihkan(); }, ubahT = (x: Partial<OpsiTanda>) => { setT((l) => ({ ...l, ...x })); bersihkan(); };

  const angka = bacaBulat(mulai, MAKS_MULAI), pakaiN = apa !== 'tanda', pakaiT = apa !== 'nomor', pakaiLogo = pakaiT && isi === 'logo', asing = hurufAsing(T.teks);
  const salahTeks = pakaiT && !pakaiLogo ? (!T.teks.trim() ? 'Tulis teks watermark-nya.' : asing.length ? `Huruf ${asing.join(' ')} belum bisa dipakai. Ganti atau hapus.` : '') : '';
  const kurang = pakaiN && !angka ? 'Isi angka awal nomor halaman.' : salahTeks || (pakaiLogo && !logo ? 'Pilih gambar logonya.' : '');
  const opsi = useMemo((): OpsiCap | null => (kurang ? null : { nomor: pakaiN ? { ...N, mulai: angka! } : null, tanda: pakaiT ? { ...T, teks: T.teks.trim() } : null }), [N, T, angka, kurang, pakaiN, pakaiT]);
  const tenang = useTenang(kurang)[0];

  // pratinjau: satu halaman diambil sekali, lalu dicap ulang setiap pilihan berubah
  const [satu, setSatu] = useState<{ asal: Blob; ke: number; isi: Blob } | null>(null), [cap, setCap] = useState<Blob | null>(null), [salahPratinjau, setSalahPratinjau] = useState('');
  const sumber = F?.isi ?? null, nama = F?.nama ?? '', jumlah = F?.halaman ?? 0;
  useEffect(() => {
    if (!sumber) return;
    let hidup = true;
    intip.minta({ apa: 'aturPdf', files: [{ name: nama, isi: sumber }], bagian: [[{ n: ke, putar: 0 }]] }).then(([h]) => { if (hidup) setSatu({ asal: sumber, ke, isi: h.blob }); }, (e: Error) => { if (hidup) setSalahPratinjau(e.message); });
    return () => { hidup = false; };
  }, [intip, ke, nama, sumber]);
  const lembar = satu && satu.asal === sumber && satu.ke === ke ? satu.isi : null, berkasLogo = pakaiLogo ? logo : null;
  useEffect(() => {
    if (!lembar || !opsi) return;
    let hidup = true;
    const t = setTimeout(() => {
      intip.minta({ apa: 'capPdf', files: [{ name: 'pratinjau.pdf', isi: lembar }], logo: berkasLogo, opsi, letak: { i: ke, jumlah } }).then((h) => { if (hidup) { setCap(h.blob); setSalahPratinjau(''); } }, (e: Error) => { if (hidup) setSalahPratinjau(e.message); });
    }, 200);
    return () => { hidup = false; clearTimeout(t); };
  }, [berkasLogo, intip, jumlah, ke, lembar, opsi]);
  const S = usePenampil(F ? cap : null), [lama, setLama] = useState<typeof S>(null);
  if (S?.P && S !== lama) setLama(S); // pratinjau lama tetap tampil sampai yang baru siap

  return (
    <div className="tb" ref={kotak}>
      <PilihPdf id="nw-file" D={D} pekerja={pekerja} sibuk={sibuk} onUbah={mulaiLagi} />
      <Pilih nama="nw-apa" judul="Yang ditambahkan" L={[['nomor', 'Nomor halaman'], ['tanda', 'Watermark'], ['dua', 'Keduanya']]} nilai={apa} sibuk={sibuk} onPilih={(v) => { setApa(v); bersihkan(); }} />
      <div className="nw">
        <div className="nw-v">
          <h2>Pratinjau</h2>
          <div className="nw-k" data-siap={(F && S?.P) || undefined}>{F && lama?.P ? <Lukisan key={ke} P={S?.P ?? lama.P} n={0} sisi={640} /> : <p>{F ? 'Menyiapkan pratinjau...' : 'Pilih PDF untuk melihat hasilnya di sini.'}</p>}</div>
          {F && F.halaman > 1 ? (
            <div className="nw-g">
              <button type="button" aria-label="Halaman sebelumnya" aria-disabled={!ke} onClick={() => { if (ke) setKe(ke - 1); }}><Icon name="arrow-left" /></button>
              <span role="status">Halaman {ke + 1} dari {F.halaman}{pakaiN && opsi && !tulisNomor(ke, F.halaman, opsi.nomor!) ? ', tanpa nomor' : ''}</span>
              <button type="button" aria-label="Halaman berikutnya" aria-disabled={ke === F.halaman - 1} onClick={() => { if (ke < F.halaman - 1) setKe(ke + 1); }}><Icon name="arrow-right" /></button>
            </div>
          ) : null}
          <Galat>{F && !kurang ? salahPratinjau || S?.galat || '' : ''}</Galat>
        </div>
        <div className="nw-o">
          {pakaiN ? (
            <section className="nw-s" aria-labelledby="nw-hn">
              <h2 id="nw-hn">Nomor halaman</h2>
              <Pilih nama="nw-posisi" judul="Posisi" kelas="k3 nw-p" L={POSISI} nilai={N.posisi} sibuk={sibuk} onPilih={(posisi) => ubahN({ posisi })} />
              <div className="nw-d">
                <div className="gb-n"><label htmlFor="nw-format">Format</label><select id="nw-format" className="inp" value={N.format} disabled={sibuk} onChange={(e) => ubahN({ format: e.target.value })}>{FORMAT.map(([v]) => <option key={v} value={v}>{contohFormat(jumlah, { format: v, mulai: angka || 1, lewati: N.lewati })}</option>)}</select></div>
                <div className="gb-n"><label htmlFor="nw-mulai">Mulai dari angka</label><Isian id="nw-mulai" className="inp" type="text" inputMode="numeric" autoComplete="off" value={mulai} disabled={sibuk} aria-invalid={!angka || undefined} onIsi={(v) => { setMulai(v); bersihkan(); }} /></div>
              </div>
              <label className="tg"><input id="nw-lewati" type="checkbox" checked={N.lewati} disabled={sibuk} onChange={(e) => ubahN({ lewati: e.target.checked })} /> Lewati halaman pertama (sampul)</label>
              <Pilih nama="nw-ukuran" judul="Ukuran nomor" L={UKURAN} nilai={N.ukuran} sibuk={sibuk} onPilih={(ukuran) => ubahN({ ukuran })} />
              <Warna nama="nw-warna" nilai={N.warna} sibuk={sibuk} onPilih={(warna) => ubahN({ warna })} />
            </section>
          ) : null}
          {pakaiT ? (
            <section className="nw-s" aria-labelledby="nw-ht">
              <h2 id="nw-ht">Watermark</h2>
              <Pilih nama="nw-isi" judul="Isi watermark" kelas="k2" L={[['teks', 'Teks'], ['logo', 'Logo']]} nilai={isi} sibuk={sibuk} onPilih={(v) => { setIsi(v); bersihkan(); }} />
              {pakaiLogo ? (
                <div className="nw-l">
                  <input type="file" id="nw-logo" accept="image/png,image/jpeg,image/webp" disabled={sibuk} aria-describedby="nw-logo-p" onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ''; if (x) { setLogo(x); bersihkan(); } }} />
                  <label className="btn out" htmlFor="nw-logo"><Icon name="image" /> {logo ? 'Ganti Logo' : 'Pilih Logo'}</label>
                  <small id="nw-logo-p">{logo ? <bdi>{logo.name}</bdi> : 'PNG, JPG, atau WebP. PNG transparan paling rapi.'}</small>
                </div>
              ) : (
                <div className="gb-n"><label htmlFor="nw-teks">Teks</label><Isian id="nw-teks" className="inp" type="text" autoComplete="off" maxLength={MAKS_TANDA} value={T.teks} disabled={sibuk} aria-invalid={!!salahTeks || undefined} onIsi={(v) => ubahT({ teks: v })} /></div>
              )}
              <Pilih nama="nw-letak" judul="Letak" L={LETAK} nilai={T.letak} sibuk={sibuk} onPilih={(letak) => ubahT({ letak })} />
              <Pilih nama="nw-besar" judul="Ukuran watermark" L={UKURAN} nilai={T.ukuran} sibuk={sibuk} onPilih={(ukuran) => ubahT({ ukuran })} />
              {pakaiLogo ? null : <Warna nama="nw-warna-t" nilai={T.warna} sibuk={sibuk} onPilih={(warna) => ubahT({ warna })} />}
              <div className="gb-n"><label htmlFor="nw-pekat">Kepekatan: {Math.round(T.pekat * 100)}%</label><input id="nw-pekat" className="nw-r" type="range" min={5} max={100} step={5} value={Math.round(T.pekat * 100)} disabled={sibuk} onChange={(e) => ubahT({ pekat: +e.target.value / 100 })} /></div>
            </section>
          ) : null}
        </div>
      </div>
      <p className="bk-i"><b>Watermark bukan pengaman.</b> Orang dengan aplikasi yang tepat masih bisa menghapusnya. Untuk membatasi siapa yang membuka file, pakai Kunci PDF.</p>

      <Galat>{galat}</Galat>
      {maju ? <Progress maju={maju} onBatal={batal} /> : (
        <div className="tb-act">
          <button ref={utama} type="button" className="btn pri" disabled={!F || !opsi} aria-describedby="nw-kurang" onClick={() => void jalankan({ apa: 'capPdf', files: [{ name: F!.nama, isi: F!.isi }], logo: berkasLogo, opsi: opsi! })}><Icon name="stamp" /> Buat PDF</button>
          <small id="nw-kurang" className="gb-k" role="status">{kurang && tenang ? kurang : ''}</small>
        </div>
      )}
      {H ? <DaftarHasil pekerja={pekerja} hasil={[{ nama: H.nama, blob: H.blob, ket: `${H.halaman} halaman` }]} judul="PDF siap" zipNama="" /> : null}
    </div>
  );
}
