'use client';
/* Pratinjau dokumen: halaman SVG dari daftar operasi yang sama dengan PDF, zoom, paskan, layar penuh. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Doc } from '@/lib/engine/doc';
import { renderSvg } from '@/lib/engine/svg';
import { Icon } from './Icon';
import { Dialog, DialogClose, DialogContent, DialogTitle } from './ui/dialog';

interface Props {
  doc: Doc;
  short: string;
  title: string;
  tplName: string;
  /** ganti nilai ini untuk mengembalikan zoom ke otomatis */
  resetKey: string;
  tpop: React.ReactNode;
  tpopOpen: boolean;
  setTpopOpen: (o: boolean) => void;
  onPdf: () => void;
  busy: boolean;
}

export function DocumentPreview({ doc, short, title, tplName, resetKey, tpop, tpopOpen, setTpopOpen, onPdf, busy }: Props) {
  const scr = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  const [auto, setAuto] = useState(1);
  const [full, setFull] = useState(false);
  const [lastKey, setLastKey] = useState(resetKey);
  if (lastKey !== resetKey) {
    setLastKey(resetKey);
    setZoom(null);
  }
  const fullW = (doc.W * 4) / 3;

  const measure = useCallback(() => {
    const e = scr.current;
    if (!e || !e.clientWidth) return;
    const w = e.clientWidth - (innerWidth < 600 ? 32 : 52);
    setAuto(Math.min(1.1, Math.min(w, doc.W > doc.H ? 900 : 720) / fullW));
  }, [doc.W, doc.H, fullW]);
  useLayoutEffect(measure, [measure, resetKey]);
  useEffect(() => {
    const f = () => { setZoom(null); measure(); };
    addEventListener('resize', f);
    const ro = new ResizeObserver(measure);
    if (scr.current) ro.observe(scr.current);
    return () => { removeEventListener('resize', f); ro.disconnect(); };
  }, [measure]);

  let z = zoom ?? auto;
  if (doc.W < 300 && z > 1.1) z = 1.1;

  const step = (d: number) => setZoom(Math.min(2, Math.max(0.3, Math.round((z + d * 0.1) * 10) / 10)));
  const fit = () => {
    const c = scr.current;
    if (!c) return;
    const h = (innerWidth > 1020 ? c.clientHeight : innerHeight - 290) - 52;
    setZoom(Math.min((c.clientWidth - 32) / fullW, h / ((doc.H * 4) / 3)));
  };
  /* di layar kecil, ketuk halaman untuk memperbesar ke ukuran baca */
  const tap = (e: React.MouseEvent) => {
    const p = (e.target as Element).closest('#pgs .sheet');
    if (!p || innerWidth > 1020) return;
    const c = scr.current!;
    const r = p.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width;
    if (z < 0.85) {
      setZoom(1);
      requestAnimationFrame(() => { c.scrollLeft = fx * c.scrollWidth - c.clientWidth / 2; });
    } else setZoom(null);
  };

  const pages = doc.pages.map((_, i) => renderSvg(doc, i));
  return (
    <>
      <div className="pbar">
        <b>Pratinjau <small id="pcount">{pages.length > 1 ? pages.length + ' halaman' : ''}</small></b>
        <button type="button" className="btn out sm" id="tpop-b" aria-expanded={tpopOpen} aria-controls="tpop" onClick={() => setTpopOpen(!tpopOpen)}>
          <Icon name="layout-template" /> <span id="tname">{tplName}</span><Icon name="chevron-down" className="s" />
        </button>
        <div className="zm">
          <button type="button" className="ib" aria-label="Perkecil" onClick={() => step(-1)}><Icon name="zoom-out" /></button>
          <span className="z" id="zv" aria-live="polite">{Math.round(z * 100)}%</span>
          <button type="button" className="ib" aria-label="Perbesar" onClick={() => step(1)}><Icon name="zoom-in" /></button>
          <button type="button" className="ib" aria-label="Paskan ke layar" title="Paskan ke layar" onClick={fit}><Icon name="shrink" /></button>
        </div>
        <button type="button" className="ib" aria-label="Pratinjau layar penuh" title="Layar penuh" onClick={() => setFull(true)}><Icon name="expand" /></button>
      </div>
      <div className="pop" id="tpop" hidden={!tpopOpen}>{tpopOpen ? tpop : null}</div>
      <div className="scr" id="scr" ref={scr} tabIndex={0} role="region" aria-label="Pratinjau dokumen" onClick={tap}>
        <div className="pgs" id="pgs" style={{ width: fullW * z + 'px' }}>
          {pages.map((svg, i) => (
            <div key={i} className="sheet" role="img" aria-label={`Halaman ${i + 1} dari ${pages.length}, ${short}`} dangerouslySetInnerHTML={{ __html: svg }} />
          ))}
        </div>
      </div>
      <Dialog open={full} onOpenChange={setFull}>
        <DialogContent id="dfull" aria-labelledby="df-t">
          <div className="fb2 dark">
            <DialogTitle asChild><b id="df-t">{title}</b></DialogTitle>
            <button type="button" className="btn wht sm" disabled={busy} aria-busy={busy || undefined} onClick={() => { setFull(false); onPdf(); }}>
              {busy ? <><Icon name="loader-circle" className="spin" /> Menyiapkan…</> : <><Icon name="download" /> Unduh PDF</>}
            </button>
            <DialogClose className="ib" aria-label="Tutup layar penuh"><Icon name="x" /></DialogClose>
          </div>
          <div className="pgs">
            {pages.map((svg, i) => <div key={i} className="sheet" dangerouslySetInnerHTML={{ __html: svg }} />)}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
