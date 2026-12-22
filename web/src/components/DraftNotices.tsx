'use client';
/* Pemberitahuan draf, sekali per pemuatan halaman (di editor maupun beranda/hero):
   draf terakhir rusak, tampilan draf diganti bawaan, draf terakhir tidak dibuka karena pengguna sudah mengetik,
   dan migrasi draf lama yang gagal (sekali per sesi tab; dicoba lagi pada kunjungan berikutnya).
   Toast tidak memindahkan fokus; tombol ke Draf Saya tetap melewati pertanyaan simpan. */
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { migrate } from '@/lib/drafts';
import { getVersion, subscribe, takeNotices, type Notice } from '@/lib/store';
import { editorRef, useConfirmLeave } from './LeaveGuard';
import { useToast } from './Toaster';

/** Penanda sesi tab: pesan migrasi gagal sudah ditampilkan. */
export const MIGRATION_NOTICE_KEY = 'praktisin.migrasi.diberitahu';

const TEXT: Record<Notice, [string, 'err' | 'info', boolean]> = {
  broken: ['Draf terakhir rusak sehingga tidak bisa dimuat. Formulir biasa dibuka; draf itu tetap ada di Draf Saya.', 'err', true],
  repaired: ['Sebagian tampilan draf ini sudah tidak tersedia dan diganti ke bawaan.', 'info', false],
  skipped: ['Draf terakhirmu tidak dibuka agar ketikanmu aman. Draf itu ada di Draf Saya.', 'info', true],
};

export function DraftNotices() {
  const toast = useToast();
  const router = useRouter();
  const leave = useConfirmLeave();
  const v = useSyncExternalStore(subscribe, getVersion, () => 0);

  const toDrafts = useCallback(async () => {
    if (await leave(editorRef.id)) router.push('/draf/');
  }, [leave, router]);

  useEffect(() => {
    for (const [k] of takeNotices()) {
      const [msg, kind, link] = TEXT[k];
      toast(msg, kind, link ? ['Draf Saya', () => void toDrafts()] : undefined);
    }
  }, [v, toast, toDrafts]);

  useEffect(() => {
    migrate().catch(() => {
      try {
        if (sessionStorage.getItem(MIGRATION_NOTICE_KEY)) return;
        sessionStorage.setItem(MIGRATION_NOTICE_KEY, '1');
      } catch { /* sessionStorage diblokir: tetap tampilkan */ }
      toast('Draf lamamu belum bisa dipindahkan, tetapi masih aman di browser ini.', 'info');
    });
  }, [toast]);

  return null;
}
