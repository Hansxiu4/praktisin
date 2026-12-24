'use client';
/* Terbilang Rupiah. Angka hanya ada di memori komponen ini: tidak dikirim, tidak disimpan, tidak masuk URL.
   Karena itu tidak ada <form> dan kolom nominal tidak punya name (Enter sebelum JavaScript siap akan menulisnya ke URL).
   Isian dibaca dari DOM, bukan dikendalikan React, agar ketikan sebelum hidrasi tidak hilang. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { bacaAngka, type Bacaan } from '@/lib/tools/terbilang/baca';
import { tulisAngka, tulisTerbilang, type Gaya, type Pilihan } from '@/lib/tools/terbilang/tulis';
import { Icon } from '../Icon';
import { useToast } from '../Toaster';

const GAYA: [Gaya, string][] = [['awal', 'Kapital di awal'], ['besar', 'HURUF BESAR SEMUA'], ['kecil', 'huruf kecil semua']];
/** Jeda setelah ketikan terakhir sebelum galat ditampilkan dan hasil dibacakan pembaca layar. */
const JEDA = 700;

interface Isi extends Pilihan { teks: string }
const AWAL: Isi = { teks: '', rupiah: true, gaya: 'awal' };

const bacaIsi = (box: HTMLElement): Isi => ({
  teks: box.querySelector<HTMLInputElement>('#t-angka')!.value,
  rupiah: box.querySelector<HTMLInputElement>('#t-rupiah')!.checked,
  gaya: box.querySelector<HTMLInputElement>('[name=gaya]:checked')!.value as Gaya,
});
const umumkan = (r: Bacaan, o: Pilihan) => (r.jenis === 'angka' ? tulisTerbilang(r, o) : r.jenis === 'galat' ? `${r.pesan} ${r.contoh}` : '');

/** Cadangan bila browser menolak papan klip: teksnya ditampilkan dan sudah terpilih. */
function SalinManual({ teks }: { teks: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { ref.current?.focus(); ref.current?.select(); }, []);
  return (
    <div className="tb-man">
      <label htmlFor="t-manual">Browser menolak menyalin otomatis. Teks ini sudah dipilih: tekan Ctrl+C (Cmd+C di Mac), atau tahan teksnya lalu pilih Salin.</label>
      <textarea ref={ref} id="t-manual" className="inp" readOnly rows={3} value={teks} />
    </div>
  );
}

export function TerbilangTool() {
  const toast = useToast();
  const box = useRef<HTMLDivElement | null>(null);
  const [isi, setIsi] = useState(AWAL);
  /** isian terakhir yang sudah berhenti diketik */
  const [tenang, setTenang] = useState(AWAL);
  const [manual, setManual] = useState('');

  const pasang = useCallback((el: HTMLDivElement | null) => {
    box.current = el;
    if (el) setIsi(bacaIsi(el));
  }, []);
  useEffect(() => {
    const t = setTimeout(() => setTenang(isi), JEDA);
    return () => clearTimeout(t);
  }, [isi]);

  const r = bacaAngka(isi.teks);
  const galat = r.jenis === 'galat' && tenang === isi ? r : null;
  const angka = r.jenis === 'angka' ? r : null;
  const hasil = angka ? tulisTerbilang(angka, isi) : '';

  const ubah = () => {
    setIsi(bacaIsi(box.current!));
    setManual('');
  };
  /** Sisipkan teks di posisi kursor (tombol koma dan tempelan beberapa baris). */
  const sisip = (s: string) => {
    const el = box.current!.querySelector<HTMLInputElement>('#t-angka')!;
    el.focus();
    el.setRangeText(s, el.selectionStart ?? el.value.length, el.selectionEnd ?? el.value.length, 'end');
    ubah();
  };
  /* Browser menghapus baris baru dari kolom satu baris, sehingga dua sel Excel (1500 dan 2000) menjadi 15002000.
     Ganti dengan spasi agar terbaca sebagai dua angka lalu ditolak. */
  const tempel = (e: React.SyntheticEvent, s: string) => {
    if (!/[\r\n\t]/.test(s)) return;
    e.preventDefault();
    sisip(s.trim().replace(/\s*[\r\n\t]\s*/g, ' '));
  };
  const salin = async (nama: string, teks: string) => {
    setManual('');
    try {
      await navigator.clipboard.writeText(teks);
      toast(`${nama} disalin.`);
    } catch {
      setManual(teks);
    }
  };

  return (
    <div className="tb" ref={pasang} onChange={ubah}>
      <div className="tb-in">
        <label htmlFor="t-angka">Nominal dalam angka</label>
        <div className="tb-box">
          <span aria-hidden="true">Rp</span>
          <input
            id="t-angka" type="text" inputMode="decimal" autoComplete="off" autoCorrect="off" spellCheck={false} placeholder="1.500.000"
            aria-describedby="t-info" aria-invalid={!!galat || undefined}
            onPaste={(e) => tempel(e, e.clipboardData.getData('text'))}
            onDrop={(e) => tempel(e, e.dataTransfer.getData('text'))}
            onBlur={() => setTenang(isi)}
          />
          {/* keyboard angka di sebagian HP tidak punya koma */}
          <button type="button" className="tb-koma" aria-label="Sisipkan koma untuk sen" onPointerDown={(e) => e.preventDefault()} onClick={() => sisip(',')}>,</button>
        </div>
        <p id="t-info" className={galat ? 'tb-info bad' : 'tb-info'}>
          {galat ? <><Icon name="circle-alert" /><span><b>{galat.pesan}</b> {galat.contoh}</span></> : 'Titik untuk ribuan, koma untuk sen.'}
        </p>
      </div>

      <div className="tb-out">
        <h2>Terbilang</h2>
        <p className="tb-ang">{angka ? tulisAngka(angka) : ''}{angka?.sen && !isi.rupiah ? <small> Kata rupiah tetap ditulis karena ada sen.</small> : null}</p>
        <p id="t-hasil" className={hasil.length > 160 ? 'p3' : hasil.length > 80 ? 'p2' : ''}>
          {hasil || <span className="tb-nol">Hasilnya muncul di sini.</span>}
        </p>
      </div>

      <fieldset className="tb-gaya">
        <legend>Gaya huruf</legend>
        {GAYA.map(([v, l]) => (
          <label key={v}><input type="radio" name="gaya" value={v} defaultChecked={v === AWAL.gaya} /><span>{l}</span></label>
        ))}
      </fieldset>
      <label className="tg"><input id="t-rupiah" type="checkbox" defaultChecked /> Tambah kata “rupiah”</label>

      <p className="sr" role="status">{umumkan(bacaAngka(tenang.teks), tenang)}</p>

      <div className="tb-act">
        <button type="button" className="btn pri" disabled={!angka} onClick={() => void salin('Terbilang', hasil)}><Icon name="copy" /> Salin Terbilang</button>
        <button type="button" className="btn out" disabled={!angka} onClick={() => angka && void salin('Angka', tulisAngka(angka))}><Icon name="copy" /> Salin Angka</button>
      </div>
      {manual ? <SalinManual key={manual} teks={manual} /> : null}
    </div>
  );
}
