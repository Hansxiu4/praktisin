'use client';
/* Toast ringan bergaya prototipe, dengan tombol aksi opsional (mis. Urungkan). */
import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Icon } from './Icon';

type Kind = 'ok' | 'err' | 'info';
interface T { id: number; msg: string; kind: Kind; act?: [string, () => void] }
type ToastFn = (msg: string, kind?: Kind, act?: [string, () => void]) => void;

const Ctx = createContext<ToastFn>(() => {});
export const useToast = () => useContext(Ctx);

export function Toaster({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<T[]>([]);
  const n = useRef(0);
  const toast = useCallback<ToastFn>((msg, kind = 'ok', act) => {
    const id = ++n.current;
    setList((l) => [...l.slice(-2), { id, msg, kind, act }]);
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
