'use client';
/* Hero dengan mini aplikasi invoice. Memakai keadaan invoice yang sama dengan editor. */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useSyncExternalStore } from 'react';
import { getDoc } from '@/lib/documents/registry';
import { ACCENTS, C } from '@/lib/documents/shared';
import { fresh, layout } from '@/lib/documents/state';
import type { DocState } from '@/lib/documents/types';
import { calc } from '@/lib/engine/calc';
import { money, qty } from '@/lib/engine/format';
import { renderSvg } from '@/lib/engine/svg';
import { getState, getVersion, subscribe, touch } from '@/lib/store';
import { useDownload } from './DownloadProvider';
import { Icon } from './Icon';
import { useToast } from './Toaster';

const SSR_STATE = fresh('invoice');
const noop = () => () => {};

export function HeroSection() {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const v = useSyncExternalStore(subscribe, getVersion, () => 0);
  const s: DocState = mounted ? getState('invoice') : SSR_STATE;
  const x = s.data;
  const D = getDoc('invoice')!;
  const { download, busy } = useDownload();
  const router = useRouter();
  const toast = useToast();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- v menandai perubahan isi keadaan
  const svg = useMemo(() => renderSvg(layout('invoice', s)), [s, v]);
  const t = D.tpls.find((q) => q.id === s.tpl)!;
  const ch = () => touch('invoice');

  const pdf = async () => {
    const E = await download('invoice');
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
          <label>Nomor invoice<input type="text" id="hd-no" maxLength={40} value={x.no ?? ''} onChange={(e) => { x.no = e.target.value; ch(); }} /></label>
          <label>Pelanggan<input type="text" id="hd-cu" maxLength={80} value={x.custCo ?? ''} onChange={(e) => { x.custCo = e.target.value; ch(); }} /></label>
          <div>
            <span className="lb" style={{ marginBottom: 8 }}>Item</span>
            <div id="hd-it">
              {(x.items || []).slice(0, 3).map((it: { name?: string; price?: number; qty?: number }, i: number) => (
                <div className="dit" key={i}>
                  {it.name || 'Item ' + (i + 1)}
                  <div>
                    <span>{money(it.price, x.cur)}</span>
                    <span className="step">
                      <button type="button" aria-label={`Kurangi jumlah ${it.name || ''}`} onClick={() => { it.qty = Math.max(1, (+(it.qty ?? 0) || 0) - 1); ch(); }}><Icon name="minus" className="s" /></button>
                      <output>{qty(it.qty)}</output>
                      <button type="button" aria-label={`Tambah jumlah ${it.name || ''}`} onClick={() => { it.qty = Math.max(1, (+(it.qty ?? 0) || 0) + 1); ch(); }}><Icon name="plus" className="s" /></button>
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
                <button key={q.id} type="button" aria-pressed={s.tpl === q.id} onClick={() => { s.tpl = q.id; s.accent = null; ch(); }}>{q.name}</button>
              ))}
            </div>
            <div className="sw" role="group" aria-label="Warna aksen">
              {[C.indigo, C.teal, C.orange, C.maroon].map((c) => (
                <button key={c} type="button" style={{ '--c': c } as React.CSSProperties} aria-label={ACCENTS.find((a) => a[1] === c)![0]} aria-pressed={c === (s.accent || t.accent)} onClick={() => { s.accent = c; ch(); }} />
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
