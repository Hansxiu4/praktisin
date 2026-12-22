'use client';
/* Peringatan perubahan belum disimpan: saat menutup tab, dan saat meninggalkan editor lewat tautan. */
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { BASE_PATH } from '@/lib/site';
import { anyDirty, getState, saveDraft, SaveError } from '@/lib/store';
import { useAsk } from './AskDialog';
import { useToast } from './Toaster';

/** Editor yang sedang terbuka (diisi oleh DocumentEditor). */
export const editorRef: { id: string | null } = { id: null };

export function LeaveGuard() {
  const ask = useAsk();
  const toast = useToast();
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
      const r = await ask('Simpan draf sebelum keluar?', 'Perubahanmu masih ada selama tab ini terbuka, tetapi hilang jika tab ditutup.', [
        ['stay', 'Lanjut Mengedit', 'out'],
        ['go', 'Keluar Tanpa Menyimpan', 'out'],
        ['save', 'Simpan dan Keluar', 'pri'],
      ]);
      if (r === 'save') {
        try {
          saveDraft(id);
          toast('Draf disimpan di browser ini.');
        } catch (err) {
          toast(err instanceof SaveError ? err.message : 'Draf gagal disimpan.', 'err');
          return;
        }
      }
      // a.href sudah memuat basePath, sedangkan router.push menambahkannya sendiri.
      const path = BASE_PATH && url.pathname.startsWith(BASE_PATH + '/') ? url.pathname.slice(BASE_PATH.length) : url.pathname;
      if (r === 'go' || r === 'save') router.push(path + url.search + url.hash);
    };
    window.addEventListener('beforeunload', before);
    document.addEventListener('click', click, true);
    return () => {
      window.removeEventListener('beforeunload', before);
      document.removeEventListener('click', click, true);
    };
  }, [ask, toast, router]);
  return null;
}
