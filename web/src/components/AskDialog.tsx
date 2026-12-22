'use client';
/* Dialog konfirmasi berbasis Promise: const r = await ask(judul, teks, tombol). */
import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';

type Btn = [key: string, label: string, cls: string];
type AskFn = (title: string, text: string, btns: Btn[]) => Promise<string | null>;

const Ctx = createContext<AskFn>(async () => null);
export const useAsk = () => useContext(Ctx);

export function AskProvider({ children }: { children: React.ReactNode }) {
  const [q, setQ] = useState<{ title: string; text: string; btns: Btn[] } | null>(null);
  const res = useRef<((v: string | null) => void) | null>(null);
  /* waktu dialog dibuka: klik kedua dari tombol yang ditekan ganda jatuh di luar dialog dan tidak boleh langsung menutupnya */
  const since = useRef(0);
  const ask = useCallback<AskFn>((title, text, btns) => new Promise((ok) => { res.current?.(null); res.current = ok; since.current = Date.now(); setQ({ title, text, btns }); }), []);
  const done = (v: string | null) => { const r = res.current; res.current = null; setQ(null); r?.(v); };
  return (
    <Ctx.Provider value={ask}>
      {children}
      <Dialog open={!!q} onOpenChange={(o) => { if (!o) done(null); }}>
        {q ? (
          <DialogContent id="dask" aria-describedby="ak-d" onInteractOutside={(e) => { if (Date.now() - since.current < 600) e.preventDefault(); }}>
            <div className="dl">
              <DialogTitle id="ak-t">{q.title}</DialogTitle>
              <DialogDescription id="ak-d">{q.text}</DialogDescription>
              <div className="row">
                {q.btns.map(([k, l, c]) => (
                  <button key={k} type="button" className={`btn ${c}`} onClick={() => done(k)}>{l}</button>
                ))}
              </div>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>
    </Ctx.Provider>
  );
}
