/* Tampilan panduan di bawah editor dokumen dan tool. Komponen server: isinya ada di HTML awal dan tidak menambah
   JavaScript klien. Datanya disiapkan DocumentGuide (dokumen) dan ToolGuide (tools). */
import Link from 'next/link';
import type { Guide } from '@/lib/documents/guides';
import type { WarnaTool } from '@/lib/documents/types';

export interface RelGroup { id: string; title: string; links: { href: string; label: string; icon: React.ReactNode }[] }

interface Props { col: WarnaTool; heading: string; partsTitle: string; g: Guide; rel: RelGroup[] }

export function GuideView({ col, heading, partsTitle, g, rel }: Props) {
  return (
    <section className={`guide c-${col}`} aria-labelledby="h-guide">
      <div className="wrap in">
        <header>
          <h2 id="h-guide">{heading}</h2>
          {g.when.map((p) => <p key={p} className="lead">{p}</p>)}
        </header>
        <div>
          <h3>{partsTitle}</h3>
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
        {rel.filter((r) => r.links.length).map((r) => (
          <nav key={r.id} className="grel" aria-labelledby={r.id}>
            <h3 id={r.id}>{r.title}</h3>
            <ul>
              {r.links.map((l) => <li key={l.href}><Link href={l.href}>{l.icon} {l.label}</Link></li>)}
            </ul>
          </nav>
        ))}
      </div>
    </section>
  );
}
