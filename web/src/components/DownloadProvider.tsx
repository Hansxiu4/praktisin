'use client';
/* Pembuatan PDF, PNG, dan JPG serta unduhan atau berbagi berkas. Dialog sukses (SuccessModal)
   hanya muncul setelah berkas benar-benar dibuat. Validasi wajib berjalan sebelum format apa pun, lalu
   peringatan bila masih ada kolom berisi data contoh (lib/documents/sample.ts). */
import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { getDoc } from '@/lib/documents/registry';
import { sampleFields, sampleMessage, type SampleField } from '@/lib/documents/sample';
import { fileName, layout } from '@/lib/documents/state';
import { validate, type Errors } from '@/lib/documents/validate';
import { renderPdf } from '@/lib/engine/pdf';
import { renderSvg } from '@/lib/engine/svg';
import type { Fmt } from '@/lib/export/formats';
import { saveBlob } from '@/lib/export/save';
import { getState, setState } from '@/lib/store';
import { useAsk } from './AskDialog';
import { SuccessModal, type LastFile as Last } from './SuccessModal';
import { useToast } from './Toaster';

export interface DownloadOpts {
  fmt?: Fmt;
  /** bagikan lewat menu berbagi perangkat, bukan diunduh */
  share?: boolean;
  /** dipanggil bila pengguna memilih "Perbaiki Dulu" pada peringatan data contoh */
  onFix?: (fields: SampleField[]) => void;
}

interface Ctx {
  busy: boolean;
  /** Unduh (atau bagikan) dokumen. Mengembalikan kesalahan validasi bila ada (berkas tidak dibuat). */
  download: (id: string, o?: DownloadOpts) => Promise<Errors | null>;
  /** Ganti keadaan dokumen dengan opsi Urungkan. */
  replace: (id: string, n: ReturnType<typeof getState>, msg: string) => void;
}
const C = createContext<Ctx>({ busy: false, download: async () => null, replace: () => {} });
export const useDownload = () => useContext(C);

const errName = (e: unknown) => ((e as { code?: string })?.code || '') + ((e as Error)?.name || '') + ((e as Error)?.message || '');
const why = (e: unknown, fmt: Fmt) => {
  const m = (e as Error)?.message || '';
  if (/pustaka|font dokumen/i.test(m)) return m;
  if (/declin|cancel|denied|reject|abort/i.test(errName(e))) return 'Unduhan dibatalkan. Dokumenmu tetap ada di editor.';
  return fmt === 'pdf' ? 'PDF gagal diunduh. Coba sekali lagi.' : 'Gambar gagal dibuat. Coba sekali lagi.';
};

/** Perangkat bisa membagikan berkas ini lewat menu berbagi (mis. ke WhatsApp). */
export const canShareFiles = (files: File[]) => {
  try {
    return typeof navigator !== 'undefined' && !!navigator.canShare && !!navigator.share && navigator.canShare({ files });
  } catch {
    return false;
  }
};

type ShareResult = 'ok' | 'cancel' | 'gesture' | 'fail';
const shareFiles = async (files: File[], title: string): Promise<ShareResult> => {
  if (!canShareFiles(files)) return 'fail';
  try {
    await navigator.share({ files, title });
    return 'ok';
  } catch (e) {
    const n = (e as Error)?.name;
    if (n === 'AbortError') return 'cancel';
    /* pembuatan berkas terlalu lama sehingga izin gestur habis: minta ketuk sekali lagi */
    if (n === 'NotAllowedError') return 'gesture';
    return 'fail';
  }
};

export function DownloadProvider({ children }: { children: React.ReactNode }) {
  const toast = useToast();
  const ask = useAsk();
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<Last | null>(null);
  const [open, setOpen] = useState(false);
  const busyRef = useRef(false);

  const replace = useCallback<Ctx['replace']>((id, n, msg) => {
    const old = getState(id);
    setState(id, { ...n, touched: true, dirty: true });
    toast(msg, 'info', ['Urungkan', () => setState(id, old)]);
  }, [toast]);

  const afterShare = useCallback((r: ShareResult) => {
    if (r === 'ok') toast('Dokumen dibagikan.');
    else if (r === 'fail') toast('Perangkat ini tidak bisa membagikan berkas ini. Unduh saja, lalu kirim secara manual.', 'err');
    /* 'cancel': pengguna menutup menu berbagi, tidak perlu pesan */
  }, [toast]);

  const download = useCallback(async (id: string, o: DownloadOpts = {}) => {
    const fmt = o.fmt || 'pdf';
    const D = getDoc(id);
    if (!D || busyRef.current) return null;
    /* dikunci sejak awal: tombol yang ditekan berulang tidak membuka dialog atau unduhan kedua */
    busyRef.current = true;
    try {
      const S = getState(id);
      const E = validate(D, S.data);
      if (Object.keys(E).length) return E;
      const left = sampleFields(D, S);
      if (left.length) {
        const r = await ask('Masih ada data contoh', sampleMessage(left), [
          ['fix', 'Perbaiki Dulu', 'pri'], ['go', o.share ? 'Tetap Bagikan' : 'Tetap Unduh', 'out'],
        ]);
        /* ditutup, Escape, atau Perbaiki Dulu: tidak ada berkas yang dibuat */
        if (r !== 'go') {
          if (r === 'fix') o.onFix?.(left);
          return null;
        }
      }
      setBusy(true);
      const d = layout(id, S);
      const base = fileName(id, S.data).replace(/\.pdf$/, '');
      const meta = { id, pages: d.pages.length, svg: renderSvg(d), land: d.W > d.H, fmt, sample: left.length > 0 };
      let L: Last;
      if (fmt === 'pdf') {
        const blob = await renderPdf(d, base);
        const name = base + '.pdf';
        L = { ...meta, name, blob, files: [new File([blob], name, { type: 'application/pdf' })], dpi: 0, count: 0 };
      } else {
        const { renderImages } = await import('@/lib/export/raster');
        const r = await renderImages(d, fmt, base);
        if (r.reduced) toast(`Resolusi diturunkan otomatis ke ${r.dpi} dpi agar aman dibuka di perangkat ini.`, 'info');
        L = { ...meta, name: r.name, blob: r.blob, files: r.files, dpi: r.dpi, count: r.zip ? r.files.length : 0 };
      }
      if (o.share) {
        const res = await shareFiles(L.files, base);
        if (res === 'gesture') {
          setLast({ ...L, share: true });
          setOpen(true);
        } else afterShare(res);
      } else {
        saveBlob(L.name, L.blob);
        setLast(L);
        setOpen(true);
      }
    } catch (e) {
      console.error(e);
      toast(why(e, fmt), 'err');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
    return null;
  }, [toast, afterShare, ask]);

  const again = async () => {
    if (!last) return;
    if (last.share) {
      const r = await shareFiles(last.files, last.name);
      if (r === 'ok') setOpen(false);
      afterShare(r === 'gesture' ? 'fail' : r);
      return;
    }
    setBusy(true);
    try {
      saveBlob(last.name, last.blob);
      toast('Dokumen diunduh ulang.');
    } catch (e) {
      toast(why(e, last.fmt), 'err');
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

