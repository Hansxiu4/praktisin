'use client';
/* Daftar dinamis (item, pengalaman, pendidikan, ...): tambah, hapus dengan Urungkan, dan pindah ke atas. */
import { useEffect, useRef, useState } from 'react';
import { useFieldArray } from 'react-hook-form';
import { calc } from '@/lib/engine/calc';
import { money } from '@/lib/engine/format';
import { blank, clone } from '@/lib/documents/state';
import type { Field } from '@/lib/documents/types';
import type { DocData } from '@/lib/engine/doc';
import { Icon } from '../Icon';
import { useToast } from '../Toaster';
import { fid, useEditor } from './context';
import { ErrorText, FieldControl, MoreChips } from './fields';

const isBlank = (o: DocData) => !Object.values(o).some((v) => v && v !== 1);

export function ItemEditor({ f }: { f: Field }) {
  const E = useEditor();
  const { form, errs, exp, S, id, curCode, clearErrs } = E;
  const toast = useToast();
  const { fields, append, remove, insert, move, replace } = useFieldArray({ control: form.control, name: f.k, keyName: '_rid' as 'id' });
  const alive = useRef(true);
  /* Tujuan fokus setelah tambah atau hapus. Disimpan sebagai state agar ikut commit yang sama dengan perubahan barisnya:
     efek yang tertunda dari render sebelumnya tidak bisa menghabiskannya sebelum elemen tujuan ada di DOM. */
  const [focus, setFocus] = useState<{ id: string } | null>(null);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  useEffect(() => {
    if (focus) document.getElementById(focus.id)?.focus({ preventScroll: focus.id.startsWith('add-') });
  }, [focus]);
  /* Urungkan dipanggil dari toast setelah render berikutnya: pakai fungsi terbaru, diperbarui di efek */
  const ops = useRef({ insert, replace });
  useEffect(() => {
    ops.current = { insert, replace };
  });

  const sub = f.sub || [];
  const L = (S.data[f.k] || []) as DocData[];
  const rows = f.money ? calc(S.data, curCode).rows : [];

  const add = () => {
    clearErrs(f.k + '.');
    /* jumlah baris dari formulir, bukan dari render terakhir yang bisa sudah basi */
    const n = ((form.getValues(f.k) as DocData[]) || []).length;
    append(blank(id, f.k), { shouldFocus: false });
    setFocus({ id: fid(`${f.k}.${n}.${sub[0].k}`) });
  };
  const rm = (i: number) => {
    clearErrs(f.k + '.');
    const cur = form.getValues(f.k) as DocData[];
    const old = clone(cur[i]);
    if (cur.length === 1) replace([blank(id, f.k)]);
    else remove(i);
    setFocus({ id: 'add-' + f.k });
    toast(f.l + ' dihapus.', 'info', ['Urungkan', () => {
      if (!alive.current) return;
      const now = form.getValues(f.k) as DocData[];
      clearErrs(f.k + '.');
      if (now.length === 1 && isBlank(now[0])) ops.current.replace([old]);
      else ops.current.insert(Math.min(i, now.length), old, { shouldFocus: false });
    }]);
  };
  const up = (i: number) => {
    clearErrs(f.k + '.');
    move(i, i - 1);
  };

  return (
    <div className="li" id={`l-${f.k}`}>
      {fields.map((row, i) => {
        const it = L[i] || {};
        return (
          <div key={(row as unknown as { _rid: string })._rid} className="it" role="group" aria-label={`${f.l} ${i + 1}`}>
            <div className="hd">
              <b>{f.l} {i + 1}</b>
              {i ? (
                <button type="button" className="ib" aria-label={`Pindahkan ${f.l} ${i + 1} ke atas`} onClick={() => up(i)}><Icon name="arrow-up" /></button>
              ) : null}
              <button type="button" className="ib del" aria-label={`Hapus ${f.l} ${i + 1}`} onClick={() => rm(i)}><Icon name="trash-2" /></button>
            </div>
            <div className="g">
              {sub.map((q) => {
                const k = `${f.k}.${i}.${q.k}`;
                if (q.opt && !it[q.k] && !exp.has(k)) return <MoreChips key={q.k} list={[[k, q.l]]} />;
                return <FieldControl key={q.k} f={q.opt ? { ...q, l: q.l + ' (opsional)' } : q} k={k} />;
              })}
            </div>
            {f.money ? <div className="tt"><span>Total item</span><b data-tt={i}>{money(rows[i] || 0, curCode)}</b></div> : null}
          </div>
        );
      })}
      <div className="ers" id={`f-${f.k}-e`}><ErrorText msg={errs[f.k]} /></div>
      <button type="button" className="add" id={`add-${f.k}`} onClick={add}><Icon name="plus" /> {f.add}</button>
    </div>
  );
}
