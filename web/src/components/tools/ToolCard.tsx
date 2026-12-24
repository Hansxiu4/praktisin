/* Kartu tool untuk halaman /tools/ dan beranda. */
import Link from 'next/link';
import { toolHref, type ToolDef } from '@/lib/tools/registry';
import { Icon } from '../Icon';
import { ToolIcon } from './ToolIcon';

export function ToolCard({ tool: t, h: H = 'h2' }: { tool: ToolDef; h?: 'h2' | 'h3' }) {
  return (
    <Link className={`dc tlc c-${t.col}`} href={toolHref(t)}>
      <ToolIcon tool={t} />
      <div className="tx">
        <H>{t.name}</H>
        <p>{t.desc}</p>
        <span className="lnk">Buka Tool <Icon name="arrow-right" className="go" /></span>
      </div>
    </Link>
  );
}
