'use client';
/* Panggung "Coba kustomisasi": warna aksen dan font dokumen pada invoice contoh. */
import { useMemo, useState } from 'react';
import { ACCENTS, C } from '@/lib/documents/shared';
import { fresh, layout } from '@/lib/documents/state';
import { fontLabel, type FontKey } from '@/lib/engine/fonts';
import { renderSvg } from '@/lib/engine/svg';

const SW = ACCENTS.slice(0, 7).filter((a) => a[1] !== C.black).slice(0, 6);

export function CustomizeStage() {
  const [sa, setSa] = useState(C.teal);
  const [sf, setSf] = useState<FontKey>('jakarta');
  const svg = useMemo(() => {
    const s = fresh('invoice');
    s.tpl = 'modern';
    s.accent = sa;
    s.font = sf;
    return renderSvg(layout('invoice', s));
  }, [sa, sf]);
  return (
    <div className="stage dark" id="stage">
      <div className="doc sheet" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="pan" role="group" aria-label="Coba kustomisasi">
        <div>
          <span className="lb">Warna aksen</span>
          <div className="sw">
            {SW.map(([n, c]) => (
              <button key={c} type="button" style={{ '--c': c } as React.CSSProperties} aria-label={n} aria-pressed={c === sa} onClick={() => setSa(c)} />
            ))}
          </div>
        </div>
        <div>
          <span className="lb">Font dokumen</span>
          <div className="opt">
            {(['jakarta', 'inter', 'lora'] as FontKey[]).map((k) => (
              <button key={k} type="button" aria-pressed={k === sf} style={{ fontFamily: `doc-${k}` }} onClick={() => setSf(k)}>{fontLabel(k)}</button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
