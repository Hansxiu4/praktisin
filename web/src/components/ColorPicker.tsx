'use client';
/* Pilihan warna aksen: palet tetap ditambah warna bebas. */
import { ACCENTS } from '@/lib/documents/shared';
import { Icon } from './Icon';

export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="cols" role="group" aria-label="Warna aksen">
      {ACCENTS.map(([n, c]) => (
        <button key={c} type="button" style={{ '--c': c } as React.CSSProperties} aria-label={n} title={n} aria-pressed={c === value} onClick={() => onChange(c)}>
          <span><Icon name="check" className="s" /></span>
        </button>
      ))}
      <label className="cust">
        <input type="color" id="f-color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#4f46e5'} onChange={(e) => onChange(e.target.value)} /> Warna lain
      </label>
    </div>
  );
}
