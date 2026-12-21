/* Validasi formulir dokumen dengan Zod. Aturan dan pesan sama dengan prototipe.
   Hasilnya berupa peta jalur kolom -> pesan, misalnya { 'items.0.name': 'Tambahkan minimal satu item.' }. */
import { z } from 'zod';
import { calc } from '@/lib/engine/calc';
import type { DocData } from '@/lib/engine/doc';
import type { DocDef, Field } from './types';

export type Errors = Record<string, string>;

const check = (f: Field, v: unknown, d: DocData): string => {
  if (f.r && (v === '' || v == null || (f.t === 'money' && !+(v as number)))) return f.l.replace(/ \(.*/, '') + ' belum diisi.';
  if (f.r1 && !v && !d[f.r1]) return 'Isi nama perusahaan atau nama pelanggan.';
  if (f.t === 'email' && v && !/^\S+@\S+\.\S+$/.test(String(v))) return 'Format email belum benar. Contoh: nama@bisnis.com';
  if (f.after && v && d[f.after] && String(v) < String(d[f.after])) return 'Jatuh tempo harus sama dengan atau setelah tanggal invoice.';
  if (f.t === 'qty' && !(+(v as number) > 0)) return 'Isi lebih dari 0.';
  return '';
};

/** Skema Zod untuk satu jenis dokumen. */
export const docSchema = (D: DocDef) =>
  z.record(z.string(), z.unknown()).superRefine((raw, ctx) => {
    const d = raw as DocData;
    const add = (k: string, message: string) => ctx.addIssue({ code: 'custom', path: k.split('.'), message });
    const seen = new Set<string>();
    const put = (k: string, m: string) => {
      if (m && !seen.has(k)) {
        seen.add(k);
        add(k, m);
      }
    };
    for (const c of D.form)
      for (const f of c.f) {
        if (f.t === 'list') {
          const sub = f.sub || [];
          if (sub[0]?.r) {
            const L = (d[f.k] || []) as DocData[];
            if (!L.some((i) => String(i.name ?? '').trim())) put(f.k + '.0.name', 'Tambahkan minimal satu item.');
            L.forEach((it, i) => {
              if (L.length > 1 && !it.name && !+it.price && !it.desc) return;
              sub.forEach((q) => put(`${f.k}.${i}.${q.k}`, check(q, it[q.k], d)));
            });
          }
        } else if (f.t === 'sum') {
          if (d.discType !== 'nominal' && +d.disc > 100) put('disc', 'Diskon persen maksimal 100.');
          if (d.discType === 'nominal' && +d.disc > calc(d, d.cur || 'IDR').sub) put('disc', 'Diskon tidak boleh melebihi subtotal.');
          if (d.taxOn && !(+d.tax > 0 && +d.tax <= 100)) put('tax', 'Isi tarif antara 0 dan 100, atau matikan pajak.');
        } else put(f.k, check(f, d[f.k], d));
      }
  });

/** Semua kesalahan dalam bentuk datar, urut sesuai formulir. */
export const validate = (D: DocDef, data: DocData): Errors => {
  const r = docSchema(D).safeParse(data);
  const E: Errors = {};
  if (!r.success) for (const i of r.error.issues) E[i.path.join('.')] = i.message;
  return E;
};

/** Apakah kunci error k milik bagian dengan kolom-kolom fs. */
export const errorInFields = (k: string, fs: Field[]): boolean =>
  fs.some((f) => k === f.k || k.startsWith(f.k + '.') || (f.t === 'sum' && ['disc', 'tax'].includes(k)));
