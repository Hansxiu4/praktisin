'use client';
import { createContext, useContext } from 'react';
import type { UseFormReturn, FieldErrors } from 'react-hook-form';
import type { DocData } from '@/lib/engine/doc';
import type { DocDef, DocState } from '@/lib/documents/types';
import type { Errors } from '@/lib/documents/validate';

export interface EditorCtx {
  id: string;
  D: DocDef;
  S: DocState;
  form: UseFormReturn<DocData>;
  /** kesalahan datar: jalur -> pesan */
  errs: Errors;
  recheck: (k: string, only?: boolean) => void;
  /** atur atau hapus satu pesan kesalahan */
  setErr: (k: string, m: string | null) => void;
  /** hapus semua kesalahan berawalan prefix */
  clearErrs: (prefix: string) => void;
  exp: Set<string>;
  expand: (k: string) => void;
  /** ubah tampilan (template, warna, dst.) secara immutable */
  set: (p: Partial<DocState>, why?: 'paper') => void;
  curCode: string;
  accent: string;
}

export const Ctx = createContext<EditorCtx | null>(null);
export const useEditor = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useEditor di luar DocumentEditor');
  return c;
};

export const fid = (k: string) => 'f-' + k.replace(/\./g, '-');

/** Ratakan objek kesalahan React Hook Form menjadi peta jalur -> pesan. */
export const flatErrors = (e: FieldErrors | undefined, pre = '', out: Errors = {}): Errors => {
  if (!e) return out;
  for (const [k, v] of Object.entries(e)) {
    if (!v || k === 'ref' || k === 'root') continue;
    const p = pre ? `${pre}.${k}` : k;
    const o = v as { message?: unknown; type?: unknown };
    if (typeof o.message === 'string' && o.type) out[p] = o.message;
    else if (typeof v === 'object') flatErrors(v as FieldErrors, p, out);
  }
  return out;
};
