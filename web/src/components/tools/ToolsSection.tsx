/* Bagian tools di beranda. Kosong selama jumlah tool belum cukup (MIN_PUBLIC). */
import Link from 'next/link';
import { TOOLS, toolsPublic, type ToolDef } from '@/lib/tools/registry';
import { ToolCard } from './ToolCard';

export function ToolsSection({ tools = TOOLS }: { tools?: ToolDef[] }) {
  if (!toolsPublic(tools)) return null;
  return (
    <section className="sec wrap" style={{ background: 'var(--soft)' }} aria-labelledby="h-tools">
      <div className="sec-h row">
        <div>
          <h2 id="h-tools">Tools pelengkap dokumenmu.</h2>
          <p className="lead">Langsung dipakai di browser, tanpa mendaftar.</p>
        </div>
        <Link className="btn out" href="/tools/">Lihat Semua Tools</Link>
      </div>
      <div className="grid3">{tools.slice(0, 6).map((t) => <ToolCard key={t.id} tool={t} h="h3" />)}</div>
    </section>
  );
}
