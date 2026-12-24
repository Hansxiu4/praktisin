'use client';
/* Peringatan browser saat menutup tab selama ada isian dokumen yang belum disimpan. Dipasang di layout akar agar
   tetap bekerja di /tools/. Pertanyaan saat meninggalkan editor lewat tautan ada di LeaveGuard. */
import { useEffect } from 'react';
import { hasUnsaved } from '@/lib/unsaved';

export function UnloadGuard() {
  useEffect(() => {
    const before = (e: BeforeUnloadEvent) => {
      if (!hasUnsaved()) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', before);
    return () => window.removeEventListener('beforeunload', before);
  }, []);
  return null;
}
