'use client';
/* Kartu template di galeri dan beranda. */
import { useSyncExternalStore } from 'react';
import { getDoc, isLand } from '@/lib/documents/registry';
import { colorKeyOf } from '@/lib/documents/shared';
import { getVersion, peekState, subscribe } from '@/lib/store';
import { DocSheet } from './DocSheet';
import { Icon } from './Icon';
import { catName, useTemplates } from './TemplateProvider';

/** docId dan tplId (bukan objek) agar bisa dipakai dari komponen server. */
export function TemplateCard({ docId, tplId }: { docId: string; tplId: string }) {
  const D = getDoc(docId)!;
  const t = D.tpls.find((q) => q.id === tplId)!;
  const { preview, use } = useTemplates();
  useSyncExternalStore(subscribe, getVersion, () => 0);
  const s = peekState(D.id);
  const cur = !!(s && s.touched && s.tpl === t.id);
  return (
    <article className={`tc c-${colorKeyOf(t.accent)}`}>
      <div className={`tv ${isLand(D.id) ? 'land' : ''}`}>
        <DocSheet id={D.id} tpl={t.id} />
        {cur ? <span className="sel"><Icon name="check" className="s" /> Sedang dipakai</span> : null}
        <div className="ov">
          <button type="button" className="btn wht sm" onClick={() => preview(D.id, t.id)}>Pratinjau</button>
          <button type="button" className="btn pri sm" onClick={() => use(D.id, t.id)}>Gunakan Template</button>
        </div>
      </div>
      <div className="meta">
        <h3>{D.short} — {t.name}</h3>
        <p>{catName(D.cat[0])}, gratis</p>
        <div className="acts">
          <button type="button" className="btn out sm" onClick={() => preview(D.id, t.id)}>Pratinjau</button>
          <button type="button" className="btn pri sm" onClick={() => use(D.id, t.id)}>Gunakan</button>
        </div>
      </div>
    </article>
  );
}
