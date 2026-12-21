'use client';
/* Kustomisasi tampilan: template, warna, font, ukuran logo, kertas, dan bagian yang ditampilkan. */
import { FONTS, fontLabel, type FontKey } from '@/lib/engine/fonts';
import { ColorPicker } from '../ColorPicker';
import { useEditor } from './context';
import { TemplatePicker } from './TemplatePicker';

export function CustomizePanel({ pickTpl }: { pickTpl: (tid: string) => void }) {
  const { D, S, accent, touch } = useEditor();
  const t = D.tpls.find((q) => q.id === S.tpl)!;
  const fnt = S.font || t.font;
  const logo = S.data.logo;
  const many = D.paper.length > 1;
  return (
    <>
      <div className="fd"><span className="lb">Template</span><TemplatePicker onPick={pickTpl} /></div>
      <div className="fd"><span className="lb">Warna aksen</span><ColorPicker value={accent} onChange={(c) => { S.accent = c; touch(); }} /></div>
      <div className="fd">
        <span className="lb">Font</span>
        <div className="rad" role="group" aria-label="Font">
          {(Object.keys(FONTS) as FontKey[]).map((k) => (
            <button key={k} type="button" style={{ fontFamily: `doc-${k}` }} aria-pressed={k === fnt} onClick={() => { S.font = k; touch(); }}>{fontLabel(k)}</button>
          ))}
        </div>
      </div>
      {logo ? (
        <div className={`fd ${many ? 'w' : ''}`}>
          <label htmlFor="f-lsize">Ukuran logo</label>
          <input type="range" id="f-lsize" min={28} max={72} step={2} value={S.logoSize} onChange={(e) => { S.logoSize = +e.target.value; touch(); }} />
        </div>
      ) : null}
      {many ? (
        <div className={`fd ${logo ? 'w' : ''}`}>
          <label htmlFor="f-paper">Ukuran kertas</label>
          <select className="inp" id="f-paper" value={S.paper} onChange={(e) => { S.paper = e.target.value; touch('paper'); }}>
            {D.paper.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
      ) : null}
      {Object.keys(D.show).length ? (
        <fieldset className="fd">
          <legend className="lb" style={{ padding: 0 }}>Tampilkan di dokumen</legend>
          {Object.entries(D.show).map(([k, [l]]) => (
            <label key={k} className="tg">
              <input type="checkbox" id={`f-show-${k}`} checked={!!S.show[k]} onChange={(e) => { S.show = { ...S.show, [k]: e.target.checked }; touch(); }} /> {l}
            </label>
          ))}
        </fieldset>
      ) : null}
    </>
  );
}
