'use client';
/* Galeri template: pencarian, filter dokumen, gaya, dan warna. */
import { useState } from 'react';
import { DOCS } from '@/lib/documents/registry';
import { ACCENTS, STYLES } from '@/lib/documents/shared';
import { norm } from '@/lib/search';
import { Crumb } from './Crumb';
import { Icon } from './Icon';
import { TemplateCard } from './TemplateCard';

const EMPTY = { q: '', doc: '', st: '', col: '' };

export function TemplateGallery() {
  const [G, setG] = useState(EMPTY);
  const set = (o: Partial<typeof EMPTY>) => setG((g) => ({ ...g, ...o }));
  const w = norm(G.q).split(/\s+/).filter(Boolean);
  const L = DOCS.flatMap((D) => D.tpls.map((t) => [D, t] as const)).filter(([D, t]) =>
    (!G.doc || D.id === G.doc) && (!G.st || t.st === G.st) && (!G.col || t.accent === G.col) && w.every((x) => norm(`${D.name} ${D.short} ${D.keys} ${t.name} ${t.st}`).includes(x)));
  const any = G.q || G.doc || G.st || G.col;
  return (
    <div id="v-template">
      <div className="ph wrap">
        <Crumb items={[['Beranda', '/'], ['Template']]} />
        <h1>Pilih Template Dokumen</h1>
        <p className="lead">Data yang sudah kamu isi tetap tersimpan saat berganti template.</p>
        <div className="sb">
          <div className="box">
            <Icon name="search" />
            <input id="q-tpl" type="text" autoComplete="off" aria-label="Cari template" placeholder="Cari template, misalnya invoice modern…" value={G.q} onChange={(e) => set({ q: e.target.value })} />
          </div>
        </div>
      </div>
      <div className="tool wrap">
        <div className="in">
          <label className="fsel">Dokumen{' '}
            <select className="inp" id="g-doc" style={{ width: 'auto' }} value={G.doc} onChange={(e) => set({ doc: e.target.value })}>
              <option value="">Semua</option>
              {DOCS.map((D) => <option key={D.id} value={D.id}>{D.short}</option>)}
            </select>
          </label>
          <label className="fsel">Gaya{' '}
            <select className="inp" id="g-st" style={{ width: 'auto' }} value={G.st} onChange={(e) => set({ st: e.target.value })}>
              <option value="">Semua</option>
              {Object.entries(STYLES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
            </select>
          </label>
          <div className="fsel" role="group" aria-label="Filter warna">Warna{' '}
            <div className="cols">
              {ACCENTS.map(([n, c]) => (
                <button key={c} type="button" style={{ '--c': c } as React.CSSProperties} aria-label={n} title={n} aria-pressed={G.col === c} onClick={() => set({ col: G.col === c ? '' : c })}>
                  <span><Icon name="check" className="s" /></span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="wrap" style={{ paddingBlock: '22px 88px' }}>
        <div className="res" id="gres">
          <p role="status"><b>{L.length} template</b></p>
          {any ? <button type="button" className="lnk" onClick={() => setG(EMPTY)}><Icon name="rotate-ccw" /> Atur Ulang Filter</button> : null}
        </div>
        <div className="tgrid" id="ggrid">
          {L.length ? L.map(([D, t]) => <TemplateCard key={D.id + t.id} docId={D.id} tplId={t.id} />) : (
            <div className="empty">
              <Icon name="layout-template" />
              <h3>Belum ada template dengan kombinasi ini.</h3>
              <p>Setiap template bisa diganti warnanya di editor, jadi coba longgarkan filter warna.</p>
              <button type="button" className="btn out" onClick={() => setG(EMPTY)}>Tampilkan Semua Template</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
