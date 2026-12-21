'use client';
/* Kolom formulir dari skema dokumen. Markup dan kelas sama dengan prototipe. */
import { calc } from '@/lib/engine/calc';
import { capFirst, curInfo, money, terbilang } from '@/lib/engine/format';
import type { Field } from '@/lib/documents/types';
import { Icon } from '../Icon';
import { fid, useEditor } from './context';
import { CurrencyInput, NumberInput } from './inputs';
import { ItemEditor } from './ItemEditor';
import { SumEditor } from './SumEditor';
import { UploadLogo } from './UploadLogo';

export function ErrorText({ msg }: { msg?: string }) {
  return msg ? <p className="er"><Icon name="circle-alert" /><span>{msg}</span></p> : null;
}

/** Bungkus kolom: label, bantuan, dan area pesan kesalahan. */
export function FieldShell({ f, k, children, cls = '' }: { f: Field; k: string; children: React.ReactNode; cls?: string }) {
  const { errs } = useEditor();
  const id = fid(k);
  return (
    <div className={`fd ${f.w ? 'w' : ''} ${f.s ? 's' + f.s : ''} ${cls}`.replace(/\s+/g, ' ').trim()} data-f={k}>
      <label htmlFor={id}>{f.l}{f.r || f.r1 ? <> <span className="rq" aria-hidden="true">*</span></> : null}</label>
      {children}
      {f.h ? <p className="hp" id={`${id}-h`}>{f.h}</p> : null}
      <div className="ers" id={`${id}-e`}><ErrorText msg={errs[k]} /></div>
    </div>
  );
}

/** Tombol untuk isian opsional yang belum ditampilkan. */
export function MoreChips({ list }: { list: [string, string][] }) {
  const { expand } = useEditor();
  if (!list.length) return null;
  return (
    <div className="plus">
      {list.map(([k, l]) => (
        <button key={k} type="button" className="chip" onClick={() => expand(k)}><Icon name="plus" className="s" /> {l}</button>
      ))}
    </div>
  );
}

const getPath = (o: Record<string, unknown>, k: string): unknown => k.split('.').reduce<unknown>((a, p) => (a as Record<string, unknown> | undefined)?.[p], o);

export function FieldControl({ f, k = f.k }: { f: Field; k?: string }) {
  const E = useEditor();
  const { form, errs, recheck, S, curCode } = E;
  const id = fid(k);
  const err = errs[k];
  const v = getPath(S.data, k);
  const common = {
    id,
    'aria-describedby': `${f.h ? id + '-h ' : ''}${id}-e`,
    'aria-invalid': err ? (true as const) : undefined,
    'aria-required': f.r ? (true as const) : undefined,
    maxLength: f.max,
    placeholder: f.p || '',
  };
  const blur = (val: unknown) => {
    setTimeout(() => {
      if (val || errs[k]) recheck(k);
    }, 0);
    if (k === 'custCo' || k === 'cust') recheck('custCo', true);
    if (k === 'date') recheck('due', true);
  };
  const reg = () =>
    form.register(k, {
      onChange: () => recheck(k, true),
      onBlur: (e) => blur(e.target.value),
    });

  switch (f.t) {
    case 'area':
      return <FieldShell f={f} k={k}><textarea className="inp" rows={f.rows || 3} {...common} {...reg()} /></FieldShell>;
    case 'select':
      return (
        <FieldShell f={f} k={k}>
          <select className="inp" {...common} {...form.register(k, {
            onChange: (e) => {
              if (k === 'cur' && !curInfo(e.target.value)[1]) {
                const items = (form.getValues('items') || []) as { price?: number | string }[];
                items.forEach((it, i) => { if (it.price) form.setValue(`items.${i}.price`, Math.round(+it.price)); });
              }
            },
          })}>
            {(f.o || []).map(([a, b]) => <option key={a} value={a}>{b}</option>)}
          </select>
        </FieldShell>
      );
    case 'money': {
      const sym = curInfo(curCode)[0];
      const d = S.data;
      const r = calc(d, curCode);
      const paid = +d.paid || 0;
      return (
        <FieldShell f={f} k={k}>
          <div className="mon" style={{ '--pl': `${22 + sym.length * 11}px` } as React.CSSProperties}>
            <span aria-hidden="true">{sym}</span>
            <CurrencyInput name={k} {...common} onValue={() => recheck(k, true)} onBlur={(e) => blur(e.target.value)} />
          </div>
          {f.words ? <p className="words" id="words" aria-live="polite" hidden={!+d.amount}>{capFirst(terbilang(d.amount))} rupiah</p> : null}
          {f.change ? <p className="words" id="change" aria-live="polite" hidden={!paid}>{paid >= r.total ? 'Kembalian: ' + money(paid - r.total) : 'Kurang bayar: ' + money(r.total - paid)}</p> : null}
        </FieldShell>
      );
    }
    case 'qty':
      return <FieldShell f={f} k={k}><NumberInput name={k} {...common} onValue={() => recheck(k, true)} onBlur={(e) => blur(e.target.value)} /></FieldShell>;
    case 'image':
      return <UploadLogo f={f} k={k} value={v as never} />;
    case 'list':
      return <ItemEditor f={f} />;
    case 'sum':
      return <SumEditor f={f} />;
    default: {
      const r = form.register(k, {
        onChange: () => {
          recheck(k, true);
          if (f.t === 'date') {
            recheck(k);
            if (k === 'date') recheck('due', true);
          }
        },
        onBlur: (e) => blur(e.target.value),
      });
      return (
        <FieldShell f={f} k={k}>
          <input className="inp" type={f.t} inputMode={f.im} autoComplete="off" {...common} {...r} />
        </FieldShell>
      );
    }
  }
}
