'use client';
/* Satu bagian formulir yang bisa dibuka-tutup, dengan status, ringkasan isi, dan tombol Lanjut. */
import { calc } from '@/lib/engine/calc';
import { date, money } from '@/lib/engine/format';
import type { Section } from '@/lib/documents/types';
import { errorInFields } from '@/lib/documents/validate';
import type { DocData } from '@/lib/engine/doc';
import { Icon, type IconKey } from './Icon';
import { useEditor, type EditorCtx } from './editor/context';
import { CustomizePanel } from './editor/CustomizePanel';
import { FieldControl, MoreChips } from './editor/fields';

export const LOOK: Section = { id: 'look', t: 'Kustomisasi tampilan', i: 'palette' as never, f: [] };

const say = (v: string) => (v.length > 46 ? v.slice(0, 45).trimEnd() + '…' : v);
const getPath = (o: DocData, k: string) => k.split('.').reduce<DocData | undefined>((a, p) => a?.[p], o);

/** Ringkasan isi bagian saat tertutup. */
export const brief = (c: Section, d: DocData, cur: string): string => {
  const L = c.f.find((f) => f.t === 'list');
  if (L) {
    const n = ((d[L.k] || []) as DocData[]).filter((i) => i.name || i.a).length;
    return n ? say(d.items && L.money ? `${n} item, ${money(calc(d, cur).total, cur)}` : `${n} ${L.l.toLowerCase()}`) : '';
  }
  return say(
    c.f
      .filter((f) => ['text', 'date', 'money'].includes(f.t) && getPath(d, f.k))
      .slice(0, 2)
      .map((f) => (f.t === 'date' ? date(getPath(d, f.k) as unknown as string) : f.t === 'money' ? money(getPath(d, f.k)) : String(getPath(d, f.k))))
      .join(', '),
  );
};

/** Status bagian: ['ok'|'bad'|'', teks]. */
export const secState = (c: Section, E: EditorCtx): [string, string] => {
  const { errs, D, S, curCode } = E;
  const d = S.data;
  if (c.f.length && Object.keys(errs).some((k) => errorInFields(k, c.f))) return ['bad', 'Perlu diperbaiki'];
  if (c.id === 'look') return ['', 'Template ' + D.tpls.find((t) => t.id === S.tpl)!.name];
  const req = c.f.filter((f) => f.r || f.r1);
  const L = c.f.find((f) => f.t === 'list');
  const listReq = !!L?.sub?.[0]?.r;
  if ((req.length && req.every((f) => d[f.k] || (f.r1 && d[f.r1]))) || (L && listReq && (d[L.k] as DocData[]).some((i) => i.name)))
    return ['ok', brief(c, d, curCode)];
  return req.length || listReq ? ['', 'Belum lengkap'] : ['', brief(c, d, curCode) || 'Opsional'];
};

interface Props {
  c: Section;
  open: boolean;
  next?: Section;
  onToggle: () => void;
  onNext: () => void;
  onPdf: () => void;
  pickTpl: (tid: string) => void;
  busy: boolean;
}

export function FormSection({ c, open, next, onToggle, onNext, onPdf, pickTpl, busy }: Props) {
  const E = useEditor();
  const [k, t] = secState(c, E);
  const later = (f: Section['f'][number]) => f.more && !E.S.data[f.k] && !E.exp.has(f.k) && !E.errs[f.k];
  return (
    <section className="fs" data-s={c.id}>
      <h2>
        <button type="button" id={`sh-${c.id}`} aria-expanded={open} aria-controls={`sb-${c.id}`} onClick={onToggle}>
          <span className={`dot ${k}`} aria-hidden="true">
            <Icon name={k === 'ok' ? 'check' : k === 'bad' ? 'circle-alert' : (c.i as IconKey)} className="s" />
          </span>
          <span className="hh">{c.t}<span className={`st ${k}`}>{t}</span></span>
          <Icon name="chevron-down" className="chev" />
        </button>
      </h2>
      <div className="fb" id={`sb-${c.id}`} hidden={!open}>
        {c.id === 'look' ? (
          <CustomizePanel pickTpl={pickTpl} />
        ) : (
          <>
            {c.f.filter((f) => !later(f)).map((f) => <FieldControl key={f.k} f={f} />)}
            <MoreChips list={c.f.filter(later).map((f) => [f.k, f.l] as [string, string])} />
          </>
        )}
        <div className="nx">
          {next ? (
            <button type="button" className="btn out" onClick={onNext}>Lanjut: {next.t} <Icon name="arrow-right" className="go" /></button>
          ) : (
            <button type="button" className="btn pri" disabled={busy} aria-busy={busy || undefined} onClick={onPdf}>
              {busy ? <><Icon name="loader-circle" className="spin" /> Menyiapkan…</> : <><Icon name="download" /> Unduh PDF</>}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
