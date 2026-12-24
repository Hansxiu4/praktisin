'use client';
/* Kolom nomor WhatsApp, dipakai Link WhatsApp dan QR Code. */
import { useRef } from 'react';
import { tampilNomor, type BacaanNomor } from '@/lib/tools/whatsapp/nomor';
import { Icon } from '../Icon';

export const ucapNomor = (r: BacaanNomor) => (r.jenis === 'galat' ? `${r.pesan} ${r.contoh}` : r.jenis === 'tanya' ? `Maksudmu ${tampilNomor(r.nomor)}? Tekan tombol Ya untuk memakainya.` : '');

/** Kolom nomor WhatsApp. Isiannya dibaca pemakai dari DOM lewat id; onIsi dipanggil setelah kolom diisi
    lewat kode (tombol Ya atau tempelan).
    tenang: pengguna sudah berhenti mengetik, sehingga galat dan pertanyaan boleh tampil. */
export function KolomNomor({ id, r, tenang, onIsi, onBlur }: { id: string; r: BacaanNomor; tenang: boolean; onIsi: () => void; onBlur: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const galat = tenang && r.jenis === 'galat' ? r : null;
  const tanya = tenang && r.jenis === 'tanya' ? r : null;
  /* Kolom satu baris menghapus baris baru, sehingga dua nomor menjadi satu. Koma membuatnya terbaca sebagai dua nomor. */
  const tempel = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const s = e.clipboardData.getData('text').trim(), el = e.currentTarget;
    if (!/[\r\n\t]/.test(s)) return;
    e.preventDefault();
    el.setRangeText(s.replace(/\s*[\r\n\t]\s*/g, ', '), el.selectionStart ?? el.value.length, el.selectionEnd ?? el.value.length, 'end');
    onIsi();
  };
  return (
    <div className="tb-in">
      <label htmlFor={id}>Nomor WhatsApp</label>
      <input
        ref={ref} id={id} className="inp big" type="text" inputMode="tel" autoComplete="off" autoCorrect="off" spellCheck={false} placeholder="0812 3456 7890"
        aria-describedby={`${id}-info`} aria-invalid={!!galat || undefined} onPaste={tempel} onBlur={onBlur}
      />
      <div id={`${id}-info`} className={galat ? 'tb-info bad' : tanya ? 'tb-info ask' : 'tb-info'}>
        {galat ? <><Icon name="circle-alert" /><span><b>{galat.pesan}</b> {galat.contoh}</span></>
          : tanya ? (
            <>
              <span>Maksudmu <b>{tampilNomor(tanya.nomor)}</b>?</span>
              <button type="button" className="btn out sm" onClick={() => { ref.current!.value = tampilNomor(tanya.nomor); ref.current!.focus(); onIsi(); }}>Ya</button>
            </>
          ) : r.jenis === 'nomor' ? <>Nomor tujuan: <b>{tampilNomor(r.nomor)}</b></> : 'Nomor luar Indonesia diawali + dan kode negara.'}
      </div>
    </div>
  );
}
