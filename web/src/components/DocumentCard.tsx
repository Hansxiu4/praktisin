/* Kartu dokumen: versi besar dengan pratinjau (dokumen utama) dan versi ringkas. */
import Link from 'next/link';
import { docHref, isLand } from '@/lib/documents/registry';
import type { DocDef } from '@/lib/documents/types';
import { DocIcon } from './DocIcon';
import { DocSheet } from './DocSheet';
import { Icon } from './Icon';

export const docSpec = (D: DocDef) =>
  `${D.tpls.length} template, ${[...new Set(D.paper.map((p) => p[1].split(/[ ,]/)[0]))].join(' / ').replace('Struk', 'struk 80 mm')}`;

export function DocumentCard({ doc: D, big = false }: { doc: DocDef; big?: boolean }) {
  if (big)
    return (
      <Link className={`dc top c-${D.col} ${isLand(D.id) ? 'land' : ''}`} href={docHref(D)}>
        <div className="peek" aria-hidden="true"><DocSheet id={D.id} tpl={D.tpls[0].id} /></div>
        <div className="tx">
          <DocIcon doc={D} size="l" />
          <h3>{D.name}</h3>
          <p>{D.desc}</p>
          <small>{docSpec(D)}</small>
          <span className="act">Buat Sekarang <Icon name="arrow-right" className="go" /></span>
        </div>
      </Link>
    );
  return (
    <Link className={`dc c-${D.col}`} href={docHref(D)}>
      <DocIcon doc={D} />
      <div className="tx">
        <h3>{D.name}</h3>
        <p>{D.desc}</p>
        <small>{docSpec(D)}</small>
        <span className="lnk">Buat Sekarang <Icon name="arrow-right" className="go" /></span>
      </div>
    </Link>
  );
}
