'use client';
import { isLand } from '@/lib/documents/registry';
import { ThumbSvg } from '../DocSheet';
import { Icon } from '../Icon';
import { useEditor } from './context';

export function TemplatePicker({ onPick }: { onPick: (tid: string) => void }) {
  const { D, S } = useEditor();
  return (
    <div className="tpk" role="group" aria-label="Template">
      {D.tpls.map((t) => (
        <button key={t.id} type="button" className={isLand(D.id) ? 'land' : ''} aria-pressed={S.tpl === t.id} onClick={() => onPick(t.id)}>
          <span className="bx"><ThumbSvg id={D.id} tpl={t.id} /><span className="ck"><Icon name="check" className="s" /></span></span>
          {t.name}
        </button>
      ))}
    </div>
  );
}
