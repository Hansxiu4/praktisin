'use client';
/* Direktori semua generator: pencarian dan filter kategori. */
import { useRef, useState } from 'react';
import { CATS } from '@/lib/documents/shared';
import { DOCS } from '@/lib/documents/registry';
import { rank } from '@/lib/search';
import { BASE_PATH } from '@/lib/site';
import { Crumb } from './Crumb';
import { DocumentCard } from './DocumentCard';
import { Icon } from './Icon';

export function DocumentDirectory({ initialCat = '' }: { initialCat?: string }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState(initialCat);
  const inp = useRef<HTMLInputElement>(null);
  const L = rank(q, DOCS).filter((D) => !cat || D.cat.includes(cat as never));
  const on = q || cat;
  const pick = (c: string) => {
    setCat(c);
    // history API tidak menambahkan basePath sendiri (berbeda dengan Link/router).
    window.history.replaceState(null, '', BASE_PATH + (c ? `/dokumen/${c}/` : '/dokumen/'));
  };
  const reset = () => { setQ(''); pick(''); inp.current?.focus(); };
  return (
    <div id="v-dokumen">
      <div className="ph wrap">
        <Crumb items={[['Beranda', '/'], ['Semua Dokumen']]} />
        <h1>Semua Generator Dokumen</h1>
        <p className="lead">Temukan dan buat dokumen yang sesuai dengan kebutuhanmu.</p>
        <div className="sb">
          <div className="box">
            <Icon name="search" />
            <input ref={inp} id="q-dir" type="text" autoComplete="off" aria-label="Cari generator dokumen" placeholder="Cari nama atau kegunaan dokumen…" value={q} onChange={(e) => setQ(e.target.value)} />
            <button type="button" className="ib" id="q-dirx" aria-label="Hapus pencarian" hidden={!q} onClick={() => { setQ(''); inp.current?.focus(); }}><Icon name="x" /></button>
          </div>
        </div>
      </div>
      <div className="tool wrap">
        <div className="chips x" role="group" aria-label="Filter kategori">
          {([['', '', 'Semua'], ...CATS] as [string, string, string][]).map((c) => (
            <button key={c[0]} type="button" className="chip" aria-pressed={c[0] === cat} onClick={() => pick(c[0])}>{c[2]}</button>
          ))}
        </div>
      </div>
      <div className="wrap" style={{ paddingBlock: '22px 88px' }}>
        <div className="res" id="dres">
          <p role="status"><b>{L.length} dokumen</b>{cat ? ' dalam kategori ' + CATS.find((c) => c[0] === cat)?.[2] : ''}{q ? ` untuk “${q}”` : ''}</p>
          {on ? <button type="button" className="lnk" onClick={reset}><Icon name="rotate-ccw" /> Atur Ulang Filter</button> : null}
        </div>
        <div className="grid3" id="dgrid">
          {L.length ? L.map((D) => <DocumentCard key={D.id} doc={D} />) : (
            <div className="empty">
              <Icon name="search" />
              <h3>Dokumen yang kamu cari belum tersedia.</h3>
              <p>Periksa ejaannya, atau hapus filter untuk melihat semua dokumen.</p>
              <button type="button" className="btn out" onClick={reset}>Lihat Semua Dokumen</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
