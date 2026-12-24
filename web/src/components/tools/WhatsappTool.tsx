'use client';
/* Link WhatsApp. Nomor dan pesan hanya ada di memori komponen ini: tidak dikirim, tidak disimpan, tidak masuk URL halaman.
   Isian dibaca dari DOM (seperti Terbilang) agar ketikan sebelum hidrasi tidak hilang. */
import { useRouter } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';
import { titip } from '@/lib/tools/titipan';
import { CONTOH_PESAN, hurufPesan, linkWa, MAKS_PESAN, potongTebal } from '@/lib/tools/whatsapp/link';
import { bacaNomor, tampilNomor } from '@/lib/tools/whatsapp/nomor';
import { Icon } from '../Icon';
import { SalinManual, useSalin, useTenang } from './bersama';
import { KolomNomor, ucapNomor } from './KolomNomor';

interface Isi { nomor: string; pesan: string }
const AWAL: Isi = { nomor: '', pesan: '' };
const ribuan = (n: number) => n.toLocaleString('id-ID');
const kolomPesan = (box: HTMLElement) => box.querySelector<HTMLTextAreaElement>('#w-pesan')!;
const bacaIsi = (box: HTMLElement): Isi => ({ nomor: box.querySelector<HTMLInputElement>('#w-nomor')!.value, pesan: kolomPesan(box).value });
const LEBIH = `Pesan terlalu panjang. Ringkas sampai ${ribuan(MAKS_PESAN)} karakter.`;

const umumkan = (o: Isi) => {
  const r = bacaNomor(o.nomor);
  if (hurufPesan(o.pesan) > MAKS_PESAN) return LEBIH;
  return r.jenis === 'nomor' ? `Link siap untuk ${tampilNomor(r.nomor)}.` : ucapNomor(r);
};

export function WhatsappTool() {
  const router = useRouter();
  const box = useRef<HTMLDivElement | null>(null);
  const { salin, manual, tutup } = useSalin();
  const [isi, setIsi] = useState(AWAL);
  const [tenang, setTenang] = useTenang(isi);
  /** contoh yang menunggu persetujuan karena akan mengganti pesan yang sudah diketik */
  const [ganti, setGanti] = useState<string | null>(null);

  const pasang = useCallback((el: HTMLDivElement | null) => {
    box.current = el;
    if (el) setIsi(bacaIsi(el));
  }, []);
  const ubah = () => {
    setIsi(bacaIsi(box.current!));
    setGanti(null);
    tutup();
  };

  const r = bacaNomor(isi.nomor), n = hurufPesan(isi.pesan), lebih = n > MAKS_PESAN;
  const link = r.jenis === 'nomor' && !lebih ? linkWa(r.nomor, isi.pesan) : '';

  const pakai = (pesan: string) => {
    const el = kolomPesan(box.current!);
    el.value = pesan;
    el.focus();
    ubah();
  };
  const contoh = (pesan: string) => {
    if (!isi.pesan.trim() || CONTOH_PESAN.some((c) => c.pesan === isi.pesan)) pakai(pesan);
    else setGanti(pesan);
  };

  return (
    <div className="tb" ref={pasang} onInput={ubah}>
      <KolomNomor id="w-nomor" r={r} tenang={tenang === isi} onIsi={ubah} onBlur={() => setTenang(isi)} />

      <div className="tb-in">
        <label htmlFor="w-pesan">Pesan pembuka (opsional)</label>
        <textarea id="w-pesan" className="inp" rows={4} autoComplete="off" placeholder="Halo, saya mau tanya..." aria-describedby="w-pesan-info" aria-invalid={lebih || undefined} />
        <p id="w-pesan-info" className={lebih ? 'wa-n bad' : 'wa-n'}>
          {lebih ? <b>{LEBIH} </b> : null}{ribuan(n)} dari {ribuan(MAKS_PESAN)} karakter
        </p>
        <div className="wa-c" role="group" aria-label="Contoh pesan siap pakai">
          {CONTOH_PESAN.map((c) => <button key={c.nama} type="button" className="btn out sm" onClick={() => contoh(c.pesan)}>{c.nama}</button>)}
        </div>
        {ganti !== null ? (
          <div className="wa-g" role="group" aria-labelledby="w-ganti">
            <p id="w-ganti">Ganti pesan yang sudah kamu ketik dengan contoh ini?</p>
            <button type="button" className="btn pri sm" onClick={() => pakai(ganti)}>Ganti Pesan</button>
            <button type="button" className="btn out sm" autoFocus onClick={() => { setGanti(null); kolomPesan(box.current!).focus(); }}>Batal</button>
          </div>
        ) : null}
      </div>

      <div className="tb-out wa-out">
        <h2>Link WhatsApp</h2>
        <p id="w-link">{link || <span className="tb-nol">Isi nomor di atas, lalu link muncul di sini.</span>}</p>
      </div>
      <p className="sr" role="status">{umumkan(tenang)}</p>

      <div className="tb-act">
        <button type="button" className="btn pri" disabled={!link} onClick={() => void salin('Link', link)}><Icon name="copy" /> Salin Link</button>
        {link ? <a className="btn out" href={link} target="_blank" rel="noopener noreferrer"><Icon name="arrow-right" /> Buka WhatsApp</a>
          : <button type="button" className="btn out" disabled><Icon name="arrow-right" /> Buka WhatsApp</button>}
        <button type="button" className="btn out" disabled={!link} onClick={() => { titip(isi); router.push('/tools/qr-code/'); }}><Icon name="qr-code" /> Buat QR dari Link Ini</button>
      </div>
      {manual ? <SalinManual key={manual} teks={manual} /> : null}

      <div className="wa-p">
        <h2>Pratinjau pesan</h2>
        <p id="w-lihat">{isi.pesan.trim() ? potongTebal(isi.pesan).map((p, i) => (p.tebal ? <strong key={i}>{p.teks}</strong> : p.teks)) : <span className="tb-nol">Tanpa pesan, percakapan terbuka dengan kolom kosong.</span>}</p>
      </div>
      <p className="wa-n">Alat ini hanya memeriksa penulisan nomor, bukan apakah nomornya terdaftar di WhatsApp. Coba dulu dengan Buka WhatsApp.</p>
    </div>
  );
}
