import type { Metadata } from 'next';
import { Crumb } from '@/components/Crumb';
import { ToolCard } from '@/components/tools/ToolCard';
import { og, SITE_NAME } from '@/lib/site';
import { TOOLS, toolsPublic } from '@/lib/tools/registry';

const title = 'Tools Online untuk Administrasi';
const description = 'Tools kecil dari Praktisin untuk melengkapi dokumenmu. Semuanya berjalan langsung di browser, gratis, dan tanpa mendaftar.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/tools/' },
  openGraph: og({ title: `${title} di ${SITE_NAME}`, description, url: '/tools/' }),
  /* belum layak diindeks selama isinya masih sedikit (MIN_PUBLIC) */
  robots: toolsPublic() ? undefined : { index: false },
};

export default function Page() {
  return (
    <div id="v-tools">
      <div className="ph wrap">
        <Crumb items={[['Beranda', '/'], ['Tools']]} />
        <h1>Tools</h1>
        <p className="lead">Alat kecil untuk melengkapi dokumenmu. Langsung dipakai di browser, tanpa mendaftar.</p>
      </div>
      <div className="wrap" style={{ paddingBlock: '32px 88px' }}>
        <div className="grid3" id="tgrid">{TOOLS.map((t) => <ToolCard key={t.id} tool={t} />)}</div>
      </div>
    </div>
  );
}
