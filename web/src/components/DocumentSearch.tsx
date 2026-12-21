'use client';
/* Kotak pencarian dengan saran (combobox): sinonim, navigasi panah, Enter, dan Escape. */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { docHref } from '@/lib/documents/registry';
import type { DocDef } from '@/lib/documents/types';
import { searchDocs } from '@/lib/search';
import { DocIcon } from './DocIcon';
import { Icon } from './Icon';

export interface SearchHandle { setQuery: (q: string) => void; focus: () => void }

interface Props { id: string; inDialog?: boolean; onPick?: () => void }

export const DocumentSearch = forwardRef<SearchHandle, Props>(function DocumentSearch({ id, inDialog = false, onPick }, ref) {
  const router = useRouter();
  const inp = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const L = searchDocs(q);
  const n = Math.min(L.length, q.trim() ? 6 : 5);
  const list = L.slice(0, n);

  const draw = (v: string) => {
    setQ(v);
    setAt(v.trim() && searchDocs(v).length ? 0 : -1);
    setOpen(true);
  };
  useImperativeHandle(ref, () => ({ setQuery: (v: string) => { draw(v); inp.current?.focus(); }, focus: () => inp.current?.focus() }));

  const go = (D: DocDef) => {
    setOpen(false);
    setQ('');
    onPick?.();
    router.push(docHref(D));
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) setOpen(true);
      if (!n) return;
      setAt((a) => (a + (e.key === 'ArrowDown' ? 1 : -1) + n) % n);
    } else if (e.key === 'Enter' && list[at] && open) {
      e.preventDefault();
      go(list[at]);
    } else if (e.key === 'Escape' && open && !inDialog) {
      setOpen(false);
    }
  };

  const listId = `${id}-l`;
  return (
    <div
      className="sb"
      ref={box}
      onBlur={(e) => {
        if (!box.current?.contains(e.relatedTarget as Node) && !inDialog) setOpen(false);
      }}
    >
      <div className="box">
        <Icon name="search" />
        <input
          ref={inp}
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-label="Cari dokumen"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && at >= 0 && list[at] ? `${id}-o${at}` : undefined}
          placeholder="Cari invoice, kuitansi, surat lamaran, atau dokumen lainnya…"
          value={q}
          onChange={(e) => draw(e.target.value)}
          onFocus={() => draw(q)}
          onKeyDown={onKey}
        />
        <button type="button" className="ib" aria-label="Hapus pencarian" hidden={!q} onClick={() => { draw(''); inp.current?.focus(); }}>
          <Icon name="x" />
        </button>
      </div>
      <div className="sug" hidden={!open}>
        {list.length ? (
          <div role="listbox" id={listId} aria-label="Saran dokumen">
            {list.map((D, i) => (
              <div
                key={D.id}
                role="option"
                id={`${id}-o${i}`}
                aria-selected={i === at}
                ref={(el) => { if (el && i === at && open) el.scrollIntoView({ block: 'nearest' }); }}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => go(D)}
              >
                <DocIcon doc={D} size="s" />
                <div>
                  <b>{D.name}</b>
                  <small>{D.desc}</small>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="none" id={listId}>
            <b>Dokumen yang kamu cari belum tersedia.</b>
            <span>Coba kata lain, misalnya “tagihan” atau “surat”.</span>
            <Link className="btn out sm" href="/dokumen/" onClick={() => { setOpen(false); onPick?.(); }}>Lihat Semua Dokumen</Link>
          </div>
        )}
      </div>
    </div>
  );
});
