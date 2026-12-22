'use client';
/* Peringatan perubahan belum disimpan: saat menutup tab, dan saat meninggalkan editor lewat tautan. */
import { useRouter } from 'next/navigation';
import { useCallback, useEffect } from 'react';
import { BASE_PATH } from '@/lib/site';
import { anyDirty, getState } from '@/lib/store';
import { useAsk } from './AskDialog';
import { useSaveDraft } from './useSaveDraft';

/** Editor yang sedang terbuka (diisi oleh DocumentEditor). */
export const editorRef: { id: string | null } = { id: null };

/** Tanya sebelum meninggalkan editor id yang belum disimpan. true bila boleh lanjut (tersimpan atau dibuang). */
export function useConfirmLeave() {
  const ask = useAsk();
  const save = useSaveDraft();
  return useCallback(async (id: string | null) => {
    if (!id || !getState(id).dirty) return true;
    const r = await ask('Simpan draf sebelum keluar?', 'Perubahanmu masih ada selama tab ini terbuka, tetapi hilang jika tab ditutup.', [
      ['stay', 'Lanjut Mengedit', 'out'],
      ['go', 'Keluar Tanpa Menyimpan', 'out'],
      ['save', 'Simpan dan Keluar', 'pri'],
    ]);
    if (r === 'save') return save(id);
    return r === 'go';
  }, [ask, save]);
}

export function LeaveGuard() {
  const confirm = useConfirmLeave();
  const router = useRouter();
  useEffect(() => {
    const before = (e: BeforeUnloadEvent) => {
      if (anyDirty()) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    const click = async (e: MouseEvent) => {
      const id = editorRef.id;
      if (!id || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank' || a.hasAttribute('download') || a.closest('[role=dialog]')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      if (!getState(id).dirty) return;
      e.preventDefault();
      e.stopPropagation();
      if (!(await confirm(id))) return;
      // a.href sudah memuat basePath, sedangkan router.push menambahkannya sendiri.
      const path = BASE_PATH && url.pathname.startsWith(BASE_PATH + '/') ? url.pathname.slice(BASE_PATH.length) : url.pathname;
      router.push(path + url.search + url.hash);
    };
    window.addEventListener('beforeunload', before);
    document.addEventListener('click', click, true);
    return () => {
      window.removeEventListener('beforeunload', before);
      document.removeEventListener('click', click, true);
    };
  }, [confirm, router]);
  return null;
}
