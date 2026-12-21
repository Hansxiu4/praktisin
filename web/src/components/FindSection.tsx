'use client';
/* Bagian "Dokumen apa yang ingin kamu buat?": pencarian dengan saran dan pencarian cepat. */
import { useRef } from 'react';
import { getDoc } from '@/lib/documents/registry';
import { DocumentSearch, type SearchHandle } from './DocumentSearch';

export function FindSection() {
  const ref = useRef<SearchHandle>(null);
  return (
    <section className="find dark" aria-labelledby="h-find">
      <div className="wrap in">
        <h2 id="h-find">Dokumen apa yang ingin kamu buat?</h2>
        <div>
          <DocumentSearch id="q-home" ref={ref} />
          <div className="chips x" id="quick" role="group" aria-label="Pencarian cepat">
            {['invoice', 'kuitansi', 'penawaran', 'suratjalan', 'cv', 'nota'].map((id) => getDoc(id)).filter((D) => !!D).map((D) => (
              <button key={D.id} type="button" className="chip" onClick={() => ref.current?.setQuery(D.short)}>{D.short}</button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
