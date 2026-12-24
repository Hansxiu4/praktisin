/* Ikon tool: ikon Lucide di kotak berwarna aksen dengan lipatan sudut dari logo. */
import type { ToolDef } from '@/lib/tools/registry';
import { Icon } from '../Icon';

export function ToolIcon({ tool, size = '' }: { tool: Pick<ToolDef, 'icon' | 'col'>; size?: '' | 's' }) {
  return <span className={`ti ${size} c-${tool.col}`} aria-hidden="true"><Icon name={tool.icon} /></span>;
}
