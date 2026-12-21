import Link from 'next/link';
import { Icon } from './Icon';

/** Breadcrumb: item tanpa href adalah halaman saat ini. */
export function Crumb({ items }: { items: [string, string?][] }) {
  return (
    <nav className="crumb" aria-label="Breadcrumb">
      {items.map(([t, h], i) =>
        h ? (
          <span key={i} style={{ display: 'contents' }}><Link href={h}>{t}</Link><Icon name="chevron-right" /></span>
        ) : (
          <span key={i} aria-current="page">{t}</span>
        ),
      )}
    </nav>
  );
}
