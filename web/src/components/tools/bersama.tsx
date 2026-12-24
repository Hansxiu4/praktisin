'use client';
/* Bagian yang dipakai lebih dari satu tool: salin dengan cadangan, dan jeda sebelum galat tampil. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '../Toaster';

/** Jeda setelah ketikan terakhir sebelum galat ditampilkan dan hasil dibacakan pembaca layar. */
export const JEDA = 700;

/** Nilai terakhir yang sudah berhenti berubah, dan cara menetapkannya langsung (mis. saat kolom ditinggalkan). */
export function useTenang<T>(v: T) {
  const [tenang, setTenang] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setTenang(v), JEDA);
    return () => clearTimeout(t);
  }, [v]);
  return [tenang, setTenang] as const;
}

/** Cadangan bila browser menolak papan klip: teksnya ditampilkan dan sudah terpilih. */
export function SalinManual({ teks }: { teks: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { ref.current?.focus(); ref.current?.select(); }, []);
  return (
    <div className="tb-man">
      <label htmlFor="t-manual">Browser menolak menyalin otomatis. Teks ini sudah dipilih: tekan Ctrl+C (Cmd+C di Mac), atau tahan teksnya lalu pilih Salin.</label>
      <textarea ref={ref} id="t-manual" className="inp" readOnly rows={3} value={teks} />
    </div>
  );
}

/** Salin teks; `manual` berisi teksnya bila browser menolak. */
export function useSalin() {
  const toast = useToast();
  const [manual, setManual] = useState('');
  const salin = async (nama: string, teks: string) => {
    setManual('');
    try {
      await navigator.clipboard.writeText(teks);
      toast(`${nama} disalin.`);
    } catch {
      setManual(teks);
    }
  };
  const tutup = useCallback(() => setManual(''), []);
  return { salin, manual, tutup };
}
