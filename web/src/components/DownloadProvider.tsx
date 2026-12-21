'use client';
/* Pembuatan PDF, unduhan Blob, dan dialog sukses. Dialog hanya muncul setelah PDF benar-benar dibuat. */
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { carry, nextDocument } from '@/lib/actions';
import { docHref, getDoc } from '@/lib/documents/registry';
import { fileName, layout } from '@/lib/documents/state';
import { validate, type Errors } from '@/lib/documents/validate';
import { renderPdf } from '@/lib/engine/pdf';
import { renderSvg } from '@/lib/engine/svg';
import { getState, setState } from '@/lib/store';
import { Icon } from './Icon';
import { useToast } from './Toaster';
import { Dialog, DialogClose, DialogContent, DialogTitle } from './ui/dialog';

interface Last { id: string; name: string; blob: Blob; pages: number; svg: string; land: boolean }
interface Ctx {
  busy: boolean;
  /** Unduh PDF. Mengembalikan kesalahan validasi bila ada (PDF tidak dibuat). */
  download: (id: string) => Promise<Errors | null>;
  /** Ganti keadaan dokumen dengan opsi Urungkan. */
  replace: (id: string, n: ReturnType<typeof getState>, msg: string) => void;
}
const C = createContext<Ctx>({ busy: false, download: async () => null, replace: () => {} });
export const useDownload = () => useContext(C);

const give = (f: { name: string; blob: Blob }) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(f.blob);
  a.download = f.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3e4);
};
const why = (e: unknown) => {
  const m = (e as Error)?.message || '';
  if (/pustaka|font dokumen/i.test(m)) return m;
  if (/declin|cancel|denied|reject|abort/i.test(((e as { code?: string })?.code || '') + ((e as Error)?.name || '') + m)) return 'Unduhan dibatalkan. Dokumenmu tetap ada di editor.';
  return 'PDF gagal diunduh. Coba sekali lagi.';
};
const kb = (n: number) => (n < 1e6 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1).replace('.', ',') + ' MB');

export function DownloadProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<Last | null>(null);
  const [open, setOpen] = useState(false);
  const busyRef = useRef(false);

  const replace = useCallback<Ctx['replace']>((id, n, msg) => {
    const old = getState(id);
    n.touched = n.dirty = true;
    setState(id, n);
    toast(msg, 'info', ['Urungkan', () => setState(id, old)]);
  }, [toast]);

  const download = useCallback(async (id: string) => {
    const D = getDoc(id);
    if (!D || busyRef.current) return null;
    const S = getState(id);
    const E = validate(D, S.data);
    if (Object.keys(E).length) return E;
    busyRef.current = true;
    setBusy(true);
    try {
      const d = layout(id, S);
      const name = fileName(id, S.data);
      const blob = await renderPdf(d, name.replace(/\.pdf$/, ''));
      const L: Last = { id, name, blob, pages: d.pages.length, svg: renderSvg(d), land: d.W > d.H };
      give(L);
      setLast(L);
      setOpen(true);
    } catch (e) {
      console.error(e);
      toast(why(e), 'err');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
    return null;
  }, [toast]);

  const again = async () => {
    if (!last) return;
    setBusy(true);
    try {
      give(last);
      toast('Dokumen diunduh ulang.');
    } catch (e) {
      toast(why(e), 'err');
    }
    setBusy(false);
  };

  const X = last ? getDoc(last.id) : null;
  const go = (id: string) => router.push(docHref(id));
  return (
    <C.Provider value={{ busy, download, replace }}>
      {children}
      <Dialog open={open && !!last} onOpenChange={setOpen}>
        {last && X ? (
          <DialogContent id="ddone" aria-labelledby="dn-t">
            <DialogClose className="ib dx" aria-label="Tutup"><Icon name="x" /></DialogClose>
            <div className="done">
              <div className="vw">
                <div className={`sheet ${last.land ? 'land' : ''}`} style={{ width: '100%', maxWidth: 170 }} dangerouslySetInnerHTML={{ __html: last.svg }} />
              </div>
              <div className="tx">
                <span className="ring"><Icon name="check" /></span>
                <DialogTitle id="dn-t" style={{ fontSize: 26 }}>Dokumen berhasil dibuat!</DialogTitle>
                <p>Dokumenmu sudah siap digunakan.</p>
                <div className="fi">
                  <Icon name="file-check" />
                  <div><b>{last.name}</b><small>PDF, {kb(last.blob.size)}, {last.pages} halaman</small></div>
                </div>
                <div className="ac">
                  <button type="button" className="btn pri" data-act="again" disabled={busy} aria-busy={busy || undefined} onClick={again}>
                    {busy ? <><Icon name="loader-circle" className="spin" /> Menyiapkan…</> : <><Icon name="download" /> Unduh Ulang</>}
                  </button>
                  <button type="button" className="btn out" onClick={() => { setOpen(false); go(last.id); }}>Edit Dokumen</button>
                  <button type="button" className="btn out" onClick={() => { setOpen(false); replace(last.id, nextDocument(last.id), 'Dokumen baru siap diisi.'); go(last.id); }}>Buat Dokumen Baru</button>
                </div>
              </div>
              <div className="rel">
                <h3>Lanjut buat dokumen terkait</h3>
                <div className="chips">
                  {X.rel.map((r) => getDoc(r)).filter((r) => !!r).map((r) => (
                    <button key={r.id} type="button" className="chip" onClick={() => {
                      setOpen(false);
                      if (carry(last.id, r.id)) setTimeout(() => toast('Data yang cocok sudah disalin dari dokumen sebelumnya.'), 300);
                      go(r.id);
                    }}>
                      <Icon name={r.icon} className="s" /> Buat {r.short}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>
    </C.Provider>
  );
}
