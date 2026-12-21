'use client';
/* Akordeon FAQ. Isi sama dengan data terstruktur FAQPage di beranda. */
import Link from 'next/link';
import { useState } from 'react';
import { FAQ } from '@/lib/site';
import { Icon } from './Icon';

const rich = (a: string) =>
  a.split(/(\[\[[^\]]+\]\])/).map((p, i) => {
    const m = /^\[\[([^|]+)\|([^\]]+)\]\]$/.exec(p);
    return m ? <Link key={i} className="lnk" style={{ display: 'inline', fontSize: 'inherit', textDecoration: 'underline' }} href={m[2]}>{m[1]}</Link> : p;
  });

export function FAQAccordion() {
  const [open, setOpen] = useState<Set<number>>(() => new Set([0]));
  return (
    <div className="acc" id="acc">
      {FAQ.map(([q, a], i) => {
        const o = open.has(i);
        return (
          <div key={i} className={o ? 'open' : ''}>
            <h3>
              <button type="button" id={`fq${i}`} aria-expanded={o} aria-controls={`fa${i}`} onClick={() => setOpen((s) => { const n = new Set(s); if (o) n.delete(i); else n.add(i); return n; })}>
                {q}<Icon name="plus" />
              </button>
            </h3>
            <div className="an" id={`fa${i}`} role="region" aria-labelledby={`fq${i}`}>
              <div><p>{rich(a)}</p></div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
