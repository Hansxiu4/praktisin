'use client';
/* Pratinjau template dan "Gunakan Template": memilih template tanpa menghapus data yang sudah diisi. */
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useState } from 'react';
import { chooseTemplate } from '@/lib/actions';
import { docHref, getDoc } from '@/lib/documents/registry';
import { CATS, STYLES, colorKeyOf } from '@/lib/documents/shared';
import { DocSheet } from './DocSheet';
import { Icon } from './Icon';
import { useToast } from './Toaster';
import { Dialog, DialogClose, DialogContent, DialogTitle } from './ui/dialog';

interface Ctx { preview: (id: string, tid: string) => void; use: (id: string, tid: string) => void }
const C = createContext<Ctx>({ preview: () => {}, use: () => {} });
export const useTemplates = () => useContext(C);

export const catName = (cat: string) => CATS.find((c) => c[0] === cat)?.[1] || '';
const paperName = (l: string) => (l.split(/[ ,]/)[0] === 'Struk' ? 'Struk 80 mm' : l.split(/[ ,]/)[0]);

export function TemplateProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const toast = useToast();
  const [pv, setPv] = useState<[string, string] | null>(null);
  const use = useCallback((id: string, tid: string) => {
    const name = chooseTemplate(id, tid);
    setPv(null);
    router.push(docHref(id));
    toast('Template ' + name + ' dipilih.');
  }, [router, toast]);
  const preview = useCallback((id: string, tid: string) => setPv([id, tid]), []);
  const D = pv ? getDoc(pv[0]) : null;
  const t = D && pv ? D.tpls.find((q) => q.id === pv[1]) : null;
  return (
    <C.Provider value={{ preview, use }}>
      {children}
      <Dialog open={!!(D && t)} onOpenChange={(o) => { if (!o) setPv(null); }}>
        {D && t ? (
          <DialogContent id="dprev" aria-labelledby="pv-t">
            <DialogClose className="ib dx" aria-label="Tutup pratinjau"><Icon name="x" /></DialogClose>
            <div className={`pvm c-${colorKeyOf(t.accent)}`}>
              <div className="vw"><DocSheet id={D.id} tpl={t.id} /></div>
              <div className="tx">
                <DialogTitle id="pv-t">{D.short} — {t.name}</DialogTitle>
                <p>{D.desc}</p>
                <dl>
                  <div><dt>Harga</dt><dd>Gratis</dd></div>
                  <div><dt>Kategori</dt><dd>{catName(D.cat[0])}</dd></div>
                  <div><dt>Gaya</dt><dd>{STYLES[t.st]}</dd></div>
                  <div><dt>Ukuran kertas</dt><dd>{D.paper.map((p) => paperName(p[1])).join(', ')}</dd></div>
                </dl>
                <p style={{ fontSize: 14, color: 'var(--mute2)' }}>Warna, font, dan logo bisa kamu ubah di editor. Data pada pratinjau hanya contoh.</p>
                <button type="button" className="btn pri" onClick={() => use(D.id, t.id)}>Gunakan Template <Icon name="arrow-right" className="go" /></button>
              </div>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>
    </C.Provider>
  );
}
