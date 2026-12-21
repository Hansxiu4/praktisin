'use client';
/* Kolom angka: CurrencyInput (pemisah ribuan saat mengetik) dan NumberInput (jumlah, persen). */
import { useEffect, useRef } from 'react';
import { useController } from 'react-hook-form';
import { num } from '@/lib/engine/format';
import { useEditor } from './context';

export const showM = (v: unknown) => (v === '' || v == null ? '' : num(+(v as number), +(v as number) % 1 ? 2 : 0));
export const showQ = (v: unknown) => (v === '' || v == null ? '' : String(v).replace('.', ','));
/** Ubah teks masukan menjadi angka. m: format uang (titik ribuan diabaikan). */
export const parseNum = (v: string, m?: boolean): number | '' => {
  v = v.replace(m ? /[^\d,]/g : /[^\d.,]/g, '');
  if (!m) v = v.replace(/\.(?=\d{3}\b)/g, '');
  v = v.replace(',', '.');
  return v === '' ? '' : Math.min(+v || 0, 1e14);
};

interface P extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'name' | 'onChange'> {
  name: string;
  onValue?: (v: number | '') => void;
  /** tampilkan kosong bila nilainya 0 (diskon, biaya) */
  zeroBlank?: boolean;
}

/** Masukan uang: format titik ribuan saat mengetik, posisi kursor dipertahankan. */
export function CurrencyInput({ name, onValue, onBlur, zeroBlank, ...rest }: P) {
  const { form, curCode } = useEditor();
  const { field } = useController({ name, control: form.control });
  const ref = useRef<HTMLInputElement | null>(null);
  const dec = curCode === 'IDR' ? 0 : 2;
  useEffect(() => {
    const el = ref.current;
    const want = zeroBlank && !+field.value ? '' : showM(field.value);
    if (el && document.activeElement !== el && parseNum(el.value, true) !== parseNum(want, true)) el.value = want;
  }, [field.value, zeroBlank]);
  return (
    <input
      {...rest}
      ref={(el) => { ref.current = el; field.ref(el); }}
      name={name}
      className="inp"
      type="text"
      inputMode="decimal"
      autoComplete="off"
      data-m=""
      defaultValue={zeroBlank && !+field.value ? '' : showM(field.value)}
      onChange={(e) => {
        const i = e.currentTarget;
        const r = i.value.length - (i.selectionEnd ?? i.value.length);
        const v = dec ? i.value.replace(/[^\d,]/g, '').replace(/(,\d{0,2}).*/, '$1') : i.value.replace(/\D/g, '').slice(0, 14);
        const [a, b] = v.split(',');
        i.value = (a ? num(+a) : b != null ? '0' : '') + (b != null ? ',' + b : '');
        const p = Math.max(0, i.value.length - r);
        i.setSelectionRange(p, p);
        const n = parseNum(i.value, true);
        field.onChange(n);
        onValue?.(n);
      }}
      onBlur={(e) => { field.onBlur(); onBlur?.(e); }}
    />
  );
}

/** Masukan angka biasa (jumlah, persen, tarif pajak). */
export function NumberInput({ name, onValue, onBlur, zeroBlank, ...rest }: P) {
  const { form } = useEditor();
  const { field } = useController({ name, control: form.control });
  const ref = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    const want = zeroBlank && !+field.value ? '' : showQ(field.value);
    if (el && document.activeElement !== el && parseNum(el.value) !== parseNum(want)) el.value = want;
  }, [field.value, zeroBlank]);
  return (
    <input
      {...rest}
      ref={(el) => { ref.current = el; field.ref(el); }}
      name={name}
      className="inp"
      type="text"
      inputMode="decimal"
      autoComplete="off"
      data-n=""
      defaultValue={zeroBlank && !+field.value ? '' : showQ(field.value)}
      onChange={(e) => {
        const n = parseNum(e.currentTarget.value);
        field.onChange(n);
        onValue?.(n);
      }}
      onBlur={(e) => { field.onBlur(); onBlur?.(e); }}
    />
  );
}
