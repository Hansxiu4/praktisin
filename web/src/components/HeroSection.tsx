'use client';
/* Hero dengan mini aplikasi invoice. Memakai keadaan invoice yang sama dengan editor. */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useSyncExternalStore } from 'react';
import { getDoc } from '@/lib/documents/registry';
import { ACCENTS, C } from '@/lib/documents/shared';
import { fresh, layout } from '@/lib/documents/state';
import type { DocState } from '@/lib/documents/types';
import type { DocData } from '@/lib/engine/doc';
import { calc } from '@/lib/engine/calc';
import { money, qty } from '@/lib/engine/format';
import { renderSvg } from '@/lib/engine/svg';
import { edit, getState, subscribe } from '@/lib/store';
import { useDownload } from './DownloadProvider';
import { Icon } from './Icon';
import { useToast } from './Toaster';

const SSR_STATE = fresh('invoice');
const ID = 'invoice';
const snap = () => getState(ID);
const ssr = () => SSR_STATE;
type Item = { name?: string; price?: number; qty?: number | string };

export function HeroSection() {
  /* keadaan invoice yang sama dengan editor; saat render statis memakai data contoh */
  const s: DocState = useSyncExternalStore(subscribe, snap, ssr);
  const x = s.data;
  const D = getDoc('invoice')!;
  const { download, busy } = useDownload();
  const router = useRouter();
  const toast = useToast();
  const svg = useMemo(() => renderSvg(layout(ID, s)), [s]);
  const t = D.tpls.find((q) => q.id === s.tpl)!;
  const setData = (p: DocData) => edit(ID, { data: { ...x, ...p } });
  const step = (i: number, by: number) =>
    setData({ items: (x.items as Item[]).map((it, j) => (j === i ? { ...it, qty: Math.max(1, (+(it.qty ?? 0) || 0) + by) } : it)) });

  const pdf = async () => {
    const E = await download(ID, { onFix: () => router.push('/buat/invoice/') });
    if (E) {
      router.push('/buat/invoice/');
      toast('Lengkapi dulu kolom yang wajib di editor.', 'err');
    }
  };

  return (
    <div className="win">
      <div className="bar">
        <Icon name="receipt-text" />
        <b>Invoice untuk {x.custCo || x.cust || 'pelanggan'}</b>
        <Link className="ib" href="/buat/invoice/" aria-label="Buka di editor lengkap"><Icon name="pencil" /></Link>
        <button type="button" className="btn pri sm" disabled={busy} aria-busy={busy || undefined} onClick={pdf}>
          {busy ? <><Icon name="loader-circle" className="spin" /> Menyiapkan…</> : <><Icon name="download" /> PDF</>}
        </button>
      </div>
      <div className="main">
        <div className="dform">
          <label>Nomor invoice<input type="text" id="hd-no" maxLength={40} value={x.no ?? ''} onChange={(e) => setData({ no: e.target.value })} /></label>
          <label>Pelanggan<input type="text" id="hd-cu" maxLength={80} value={x.custCo ?? ''} onChange={(e) => setData({ custCo: e.target.value })} /></label>
          <div>
            <span className="lb" style={{ marginBottom: 8 }}>Item</span>
            <div id="hd-it">
              {((x.items || []) as Item[]).slice(0, 3).map((it, i) => (
                <div className="dit" key={i}>
                  {it.name || 'Item ' + (i + 1)}
                  <div>
                    <span>{money(it.price, x.cur)}</span>
                    <span className="step">
                      <button type="button" aria-label={`Kurangi jumlah ${it.name || ''}`} onClick={() => step(i, -1)}><Icon name="minus" className="s" /></button>
                      <output>{qty(it.qty)}</output>
                      <button type="button" aria-label={`Tambah jumlah ${it.name || ''}`} onClick={() => step(i, 1)}><Icon name="plus" className="s" /></button>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <p className="dtot"><span>Total tagihan</span><b id="hd-t">{money(calc(x, x.cur).total, x.cur)}</b></p>
        </div>
        <div className="dview">
          <div className="dctl">
            <div className="segs" role="group" aria-label="Template">
              {D.tpls.slice(0, 3).map((q) => (
                <button key={q.id} type="button" aria-pressed={s.tpl === q.id} onClick={() => edit(ID, { tpl: q.id, accent: null })}>{q.name}</button>
              ))}
            </div>
            <div className="sw" role="group" aria-label="Warna aksen">
              {[C.indigo, C.teal, C.orange, C.maroon].map((c) => (
                <button key={c} type="button" style={{ '--c': c } as React.CSSProperties} aria-label={ACCENTS.find((a) => a[1] === c)![0]} aria-pressed={c === (s.accent || t.accent)} onClick={() => edit(ID, { accent: c })} />
              ))}
            </div>
          </div>
          <div className="sheet" id="hd-p" role="img" aria-label="Pratinjau invoice" dangerouslySetInnerHTML={{ __html: svg }} />
        </div>
      </div>
      <p className="sbar"><span><Icon name="circle-check" /> Dokumen siap diunduh</span><span>PDF • Siap Cetak</span></p>
    </div>
  );
}
