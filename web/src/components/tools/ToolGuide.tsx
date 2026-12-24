/* Panduan di bawah tool (komponen server), dengan tautan ke dokumen dan tools terkait. */
import { docHref, getDoc } from '@/lib/documents/registry';
import { toolGuideOf } from '@/lib/tools/guides';
import { toolHref, TOOLS, type ToolDef } from '@/lib/tools/registry';
import { DocIcon } from '../DocIcon';
import { GuideView } from '../GuideView';
import { ToolIcon } from './ToolIcon';

export function ToolGuide({ tool: T }: { tool: ToolDef }) {
  const g = toolGuideOf(T.id);
  return (
    <GuideView
      col={T.col}
      heading={g.heading}
      partsTitle={g.partsTitle}
      g={g}
      rel={[
        { id: 'h-rel', title: 'Buat dokumennya di Praktisin', links: T.rel.docs.map((r) => getDoc(r)).filter((r) => !!r).map((r) => ({ href: docHref(r), label: r.short, icon: <DocIcon doc={r} size="s" /> })) },
        { id: 'h-relt', title: 'Tools terkait', links: TOOLS.filter((t) => T.rel.tools.includes(t.id)).map((t) => ({ href: toolHref(t), label: t.short, icon: <ToolIcon tool={t} size="s" /> })) },
      ]}
    />
  );
}
