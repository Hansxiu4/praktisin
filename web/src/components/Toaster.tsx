'use client';
/* Toast ringan bergaya prototipe, dengan tombol aksi opsional (mis. Urungkan). */
import { usePathname } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { diHalaman, tambahToast, type Toast, type ToastKind } from '@/lib/toast';
import { Icon } from './Icon';

/** `di`: halaman tempat tombolnya berlaku, bila bukan halaman yang sedang tampil (mis. pesan yang dibuat sesaat sebelum pindah). */
type ToastFn = (msg: string, kind?: ToastKind, act?: [string, () => void], di?: string) => void;

const Ctx = createContext<ToastFn>(() => {});
export const useToast = () => useContext(Ctx);

export function Toaster({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const n = useRef(0);
  const jalur = usePathname(), kini = useRef(jalur);
  useEffect(() => {
    if (kini.current === jalur) return;
    kini.current = jalur;
    setList((l) => diHalaman(l, jalur));
  }, [jalur]);
  const toast = useCallback<ToastFn>((msg, kind = 'ok', act, di) => {
    const id = ++n.current;
    setList((l) => tambahToast(l, { id, msg, kind, act, di: di ?? kini.current }));
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), act ? 7000 : 4200);
  }, []);
  return (
    <Ctx.Provider value={toast}>
      {children}
      <div id="toasts" role="status" aria-live="polite">
        {list.map((t) => (
          <div key={t.id} className={`toast ${t.kind === 'ok' ? '' : t.kind}`}>
            <Icon name={t.kind === 'err' ? 'circle-alert' : t.kind === 'info' ? 'info' : 'circle-check'} />
            <span>{t.msg}</span>
            {t.act ? (
              <button type="button" onClick={() => { setList((l) => l.filter((x) => x.id !== t.id)); t.act![1](); }}>
                {t.act[0]}
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
