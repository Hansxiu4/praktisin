/* Panduan singkat di bawah editor dokumen, dengan tautan ke dokumen dan tools terkait (komponen server). */
import { guideOf } from '@/lib/documents/guides';
import { docHref, getDoc } from '@/lib/documents/registry';
import type { DocDef } from '@/lib/documents/types';
import { toolHref, toolsForDoc } from '@/lib/tools/registry';
import { DocIcon } from './DocIcon';
import { GuideView } from './GuideView';
import { ToolIcon } from './tools/ToolIcon';

export function DocumentGuide({ doc: D }: { doc: DocDef }) {
  return (
    <GuideView
      col={D.col}
      heading={`Panduan membuat ${D.short}`}
      partsTitle="Bagian yang perlu ada"
      g={guideOf(D.id)}
      rel={[
        { id: 'h-rel', title: 'Dokumen terkait', links: D.rel.map((r) => getDoc(r)).filter((r) => !!r).map((r) => ({ href: docHref(r), label: r.short, icon: <DocIcon doc={r} size="s" /> })) },
        { id: 'h-relt', title: 'Tools terkait', links: toolsForDoc(D.id).map((t) => ({ href: toolHref(t), label: t.short, icon: <ToolIcon tool={t} size="s" /> })) },
      ]}
    />
  );
}
