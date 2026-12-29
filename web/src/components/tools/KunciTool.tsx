'use client';
/* Kunci PDF: sandi AES-256, dan melepas sandi PDF yang sandinya sudah dimasukkan. Sandinya hanya dibaca dari kolomnya saat tombol ditekan, dan tidak pernah masuk state React. */
import { useCallback, useRef, useState } from 'react';
import { masalahSandi, MIN_SANDI } from '@/lib/tools/gabung/sandi-baru';
import { dasarNama } from '@/lib/tools/gambar/nama';
import { Icon } from '../Icon';
import { useTenang } from './bersama';
import { Galat, Progress, useKerja, usePekerja } from './berkas';
import { DaftarHasil, PilihPdf, useSatuPdf } from './pdf';

export function KunciTool() {
  const pekerja = usePekerja();
  const { maju, hasil: H, galat, utama, jalankan, batal, bersihkan } = useKerja<'kunciPdf' | 'lepasSandi'>(pekerja);
  const satu = useRef<HTMLInputElement>(null), dua = useRef<HTMLInputElement>(null);
  const [masalah, setMasalah] = useState(''), [lengkap, setLengkap] = useState(false), [lihat, setLihat] = useState(false), [untuk, setUntuk] = useState('');
  const [cara, setCara] = useState<'ganti' | 'lepas'>('ganti');
  const [tenang, tetapkan] = useTenang(masalah);
  const baca = useCallback(() => {
    const a = satu.current!.value, b = dua.current!.value;
    setMasalah(masalahSandi(a, b));
    setLengkap(!!a && !!b);
    bersihkan();
  }, [bersihkan]);
  /** Kolom sandi dipasang ulang dalam keadaan kosong, jadi catatannya ikut dikosongkan. */
  const pilihCara = (c: typeof cara) => { setCara(c); setMasalah(''); setLengkap(false); bersihkan(); };
  // file lain selalu mulai dari Ganti sandi: melepas sandi harus dipilih untuk file itu sendiri
  const gantiFile = useCallback(() => { setCara('ganti'); bersihkan(); }, [bersihkan]);
  const { kotak: isiAwal, ...D } = useSatuPdf(pekerja, gantiFile, { utuh: true }), F = D.siap, sibuk = !!maju, lepas = !!F?.bersandi && cara === 'lepas';
  const kotak = useCallback((el: HTMLDivElement | null) => { isiAwal(el); if (el && satu.current) { setMasalah(masalahSandi(satu.current!.value, dua.current!.value)); setLengkap(!!satu.current!.value && !!dua.current!.value); } }, [isiAwal]);
  const kunci = () => {
    setUntuk(`${dasarNama(F!.nama)}-terkunci.pdf`);
    void jalankan({ apa: 'kunciPdf', files: [{ name: F!.nama, isi: F!.isi }], sandi: satu.current!.value });
  };
  const lepaskan = () => {
    setUntuk(`${dasarNama(F!.nama)}-tanpa-sandi.pdf`);
    void jalankan({ apa: 'lepasSandi', files: [{ name: F!.nama, isi: F!.isi }], halaman: F!.halaman });
  };
  const jenis = lihat ? 'text' : 'password', salah = !!masalah && !!tenang;
  const lain = { className: 'inp', type: jenis, autoComplete: 'new-password', autoCapitalize: 'off', spellCheck: false, disabled: sibuk, 'aria-invalid': salah || undefined, 'aria-describedby': 'kn-p', onInput: baca, onBlur: () => tetapkan(masalah) } as const;

  return (
    <div className="tb" ref={kotak}>
      <PilihPdf id="kn-file" D={D} pekerja={pekerja} sibuk={sibuk} onUbah={gantiFile} />
      {F?.bersandi ? (
        <>
          <fieldset className="tb-gaya k2" disabled={sibuk}>
            <legend>Yang ingin dilakukan</legend>
            {([['ganti', 'Ganti sandi'], ['lepas', 'Lepas sandi']] as const).map(([v, l]) => <label key={v}><input type="radio" name="kn-cara" value={v} checked={cara === v} onChange={() => pilihCara(v)} /><span>{l}</span></label>)}
          </fieldset>
          {lepas ? <p className="bk-i"><b>Siapa pun bisa membuka hasilnya.</b> Lepas sandi hanya bila kamu berhak, dan simpan file aslinya.</p> : <p className="bk-i"><b>PDF ini sudah punya sandi.</b> Di file hasil, sandi lamanya diganti dengan sandi baru di bawah.</p>}
        </>
      ) : null}
      {lepas ? null : <><div className="kn">
        <div className="gb-i"><label htmlFor="kn-satu">Sandi baru</label><input id="kn-satu" ref={satu} {...lain} /></div>
        <div className="gb-i"><label htmlFor="kn-dua">Ketik sandi sekali lagi</label><input id="kn-dua" ref={dua} {...lain} /></div>
        <p id="kn-p" role="status" className={salah ? 'bad' : undefined}>{salah ? masalah : masalah ? '' : lengkap ? 'Kedua sandi sama.' : `Minimal ${MIN_SANDI} karakter. Beberapa kata acak lebih kuat daripada tanggal lahir.`}</p>
        <label className="tg"><input id="kn-lihat" type="checkbox" checked={lihat} onChange={(e) => setLihat(e.target.checked)} /> Tampilkan sandi</label>
      </div>
      <p className="bk-i"><b>Catat sandinya sekarang.</b> Sandi tidak disimpan di mana pun, jadi Praktisin tidak bisa membukakan PDF yang sandinya hilang.</p></>}

      <Galat>{galat}</Galat>
      {maju ? <Progress maju={maju} onBatal={batal} /> : <div className="tb-act">{lepas ? <button ref={utama} type="button" className="btn pri" onClick={lepaskan}><Icon name="lock-keyhole-open" /> Lepas Sandi</button> : <button ref={utama} type="button" className="btn pri" disabled={!F || !lengkap || !!masalah} onClick={kunci}><Icon name="lock-keyhole" /> Kunci PDF</button>}</div>}
      {H ? (
        <DaftarHasil pekerja={pekerja} hasil={[{ nama: untuk, blob: H.blob, ket: `${H.halaman} halaman, ${lepas ? 'tanpa sandi' : 'terkunci AES-256'}` }]} judul={lepas ? 'PDF tanpa sandi siap' : 'PDF terkunci siap'} zipNama="">
          <p>{lepas ? 'Sudah dicoba di sini: file ini terbuka tanpa sandi dan semua halamannya ada.' : 'Sudah dicoba di sini: file ini menolak dibuka tanpa sandi dan terbuka dengan sandimu. Kirim sandinya lewat jalur yang berbeda dari filenya.'}</p>
        </DaftarHasil>
      ) : null}
    </div>
  );
}
