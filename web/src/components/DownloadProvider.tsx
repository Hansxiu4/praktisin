'use client';
/* Pembuatan PDF dan unduhan Blob. Dialog sukses (SuccessModal) hanya muncul setelah PDF benar-benar dibuat. */
import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { getDoc } from '@/lib/documents/registry';
import { fileName, layout } from '@/lib/documents/state';
import { validate, type Errors } from '@/lib/documents/validate';
import { renderPdf } from '@/lib/engine/pdf';
import { renderSvg } from '@/lib/engine/svg';
import { getState, setState } from '@/lib/store';
import { SuccessModal, type LastPdf as Last } from './SuccessModal';
import { useToast } from './Toaster';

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

export function DownloadProvider({ children }: { children: React.ReactNode }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<Last | null>(null);
  const [open, setOpen] = useState(false);
  const busyRef = useRef(false);

  const replace = useCallback<Ctx['replace']>((id, n, msg) => {
    const old = getState(id);
    setState(id, { ...n, touched: true, dirty: true });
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

  return (
    <C.Provider value={{ busy, download, replace }}>
      {children}
      <SuccessModal open={open} onOpenChange={setOpen} last={last} busy={busy} onAgain={again} onReplace={replace} />
    </C.Provider>
  );
}
