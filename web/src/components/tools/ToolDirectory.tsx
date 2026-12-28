'use client';
/* Daftar semua tool di /tools/ dengan pencarian dan saringan kelompok. Semua kartu ada di HTML awal. */
import { useRef, useState } from 'react';
import { rank } from '@/lib/search';
import { toolGroups, TOOLS } from '@/lib/tools/registry';
import { Icon } from '../Icon';
import { ToolCard } from './ToolCard';

const KELOMPOK = toolGroups().map(([nama]) => nama);

export function ToolDirectory() {
  const [q, setQ] = useState(''), [pilih, setPilih] = useState('');
  const inp = useRef<HTMLInputElement>(null);
  const L = toolGroups(rank(q, TOOLS)).filter(([nama]) => !pilih || nama === pilih), n = L.reduce((s, [, l]) => s + l.length, 0);
  const reset = () => { setQ(''); setPilih(''); inp.current?.focus(); };
  return (
    <>
      <div className="tgc">
        <div className="sb">
          <div className="box">
            <Icon name="search" />
            <input ref={inp} id="q-tools" type="text" autoComplete="off" aria-label="Cari tool" placeholder="Cari tool, misalnya kompres atau pas foto…" value={q} onChange={(e) => setQ(e.target.value)} />
            <button type="button" className="ib" aria-label="Hapus pencarian" hidden={!q} onClick={() => { setQ(''); inp.current?.focus(); }}><Icon name="x" /></button>
          </div>
        </div>
        <div className="chips x" role="group" aria-label="Saring kelompok">
          {['', ...KELOMPOK].map((k) => <button key={k} type="button" className="chip" aria-pressed={k === pilih} onClick={() => setPilih(k)}>{k || 'Semua'}</button>)}
        </div>
        <div className="res">
          <p role="status"><b>{n} tool</b>{pilih ? ` dalam kelompok ${pilih}` : ''}{q ? ` untuk “${q}”` : ''}</p>
          {q || pilih ? <button type="button" className="lnk" onClick={reset}><Icon name="rotate-ccw" /> Atur Ulang</button> : null}
        </div>
      </div>
      <div className="tgr" id="tgrid">
        {L.map(([nama, l]) => (
          <section key={nama} aria-label={nama}>
            <h2>{nama}</h2>
            <div className="grid3">{l.map((t) => <ToolCard key={t.id} tool={t} h="h3" />)}</div>
          </section>
        ))}
        {n ? null : (
          <div className="empty">
            <Icon name="search" />
            <h2>Tool yang kamu cari belum tersedia.</h2>
            <p>Coba kata lain, atau hapus saringannya untuk melihat semua tool.</p>
            <button type="button" className="btn out" onClick={reset}>Lihat Semua Tool</button>
          </div>
        )}
      </div>
    </>
  );
}
