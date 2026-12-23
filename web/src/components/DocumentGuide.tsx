/* Panduan singkat di bawah editor. Komponen server: isinya ada di HTML awal dan tidak menambah JavaScript klien. */
import Link from 'next/link';
import { guideOf } from '@/lib/documents/guides';
import { docHref, getDoc } from '@/lib/documents/registry';
import type { DocDef } from '@/lib/documents/types';
import { DocIcon } from './DocIcon';

export function DocumentGuide({ doc: D }: { doc: DocDef }) {
  const g = guideOf(D.id);
  return (
    <section className={`guide c-${D.col}`} aria-labelledby="h-guide">
      <div className="wrap in">
        <header>
          <h2 id="h-guide">Panduan membuat {D.short}</h2>
          {g.when.map((p) => <p key={p} className="lead">{p}</p>)}
        </header>
        <div>
          <h3>Bagian yang perlu ada</h3>
          <dl>
            {g.parts.map(([t, x]) => <div key={t}><dt>{t}</dt><dd>{x}</dd></div>)}
          </dl>
        </div>
        <div>
          <h3>Langkah di Praktisin</h3>
          <ol>
            {g.steps.map((s) => <li key={s}>{s}</li>)}
          </ol>
        </div>
        <div className="gfaq">
          <h3>Pertanyaan umum</h3>
          <div>
            {g.faq.map(([q, a]) => <div key={q}><h4>{q}</h4><p>{a}</p></div>)}
          </div>
        </div>
        <nav className="grel" aria-labelledby="h-rel">
          <h3 id="h-rel">Dokumen terkait</h3>
          <ul>
            {D.rel.map((r) => getDoc(r)).filter((r) => !!r).map((r) => (
              <li key={r.id}><Link href={docHref(r)}><DocIcon doc={r} size="s" /> {r.short}</Link></li>
            ))}
          </ul>
        </nav>
      </div>
    </section>
  );
}
