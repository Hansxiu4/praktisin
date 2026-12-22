'use client';
/* Simpan draf dari editor (tombol Simpan Draf, Ctrl/Cmd+S, menu draf, dialog keluar).
   - Tanpa id draf, atau "Simpan sebagai Draf Baru": membuat draf baru.
   - Dengan id draf: memperbarui draf itu, tetapi bertanya dulu bila draf itu sudah diubah dari tab lain
     sejak dibuka, atau bila nomor dokumen berbeda dari versi tersimpan (agar INV-B tidak menimpa INV-A).
   "Tersimpan" baru ditandai setelah transaksi IndexedDB selesai. */
import { useCallback, useRef } from 'react';
import { createDraft, rawDraft, setActiveDraft, StorageError, updateDraft, type DraftRecord } from '@/lib/drafts';
import { getState, markSaved } from '@/lib/store';
import { useAsk } from './AskDialog';
import { useToast } from './Toaster';

const noOf = (v: unknown) => String((v as { data?: { no?: unknown } } | null)?.data?.no ?? '');

export function useSaveDraft() {
  const ask = useAsk();
  const toast = useToast();
  const busy = useRef(false);
  return useCallback(async (id: string, asNew = false): Promise<boolean> => {
    if (busy.current) return false;
    busy.current = true;
    try {
      const s = getState(id);
      let target: DraftRecord | undefined;
      if (!asNew && s.draft) {
        target = await rawDraft(s.draft);
        if (target && target.updatedAt !== s.draftAt) {
          const r = await ask('Draf ini diubah di tab lain', `Draf “${target.name}” sudah disimpan dari tab atau jendela lain setelah kamu membukanya. Bila ditimpa, perubahan dari tab itu hilang.`, [
            ['no', 'Batal', 'out'], ['over', 'Timpa Draf Itu', 'dng'], ['new', 'Simpan sebagai Draf Baru', 'pri'],
          ]);
          if (r === 'new') target = undefined;
          else if (r !== 'over') return false;
        } else if (target && 'no' in s.data && noOf(target.state) !== noOf(s)) {
          const a = noOf(target.state) || '(kosong)', b = noOf(s) || '(kosong)';
          const r = await ask('Nomor dokumen berubah', `Draf ini tersimpan dengan nomor ${a}, sekarang ${b}. Simpan sebagai draf baru agar draf ${a} tetap utuh?`, [
            ['no', 'Batal', 'out'], ['upd', 'Perbarui Draf Ini', 'out'], ['new', 'Simpan sebagai Draf Baru', 'pri'],
          ]);
          if (r === 'new') target = undefined;
          else if (r !== 'upd') return false;
        }
      }
      const cur = getState(id);
      const rec = target ? await updateDraft(target, cur) : await createDraft(id, cur);
      markSaved(id, rec, cur);
      setActiveDraft(id, rec.id);
      toast(target ? 'Draf diperbarui di browser ini.' : 'Draf baru disimpan di browser ini.');
      return true;
    } catch (e) {
      if (!(e instanceof StorageError)) console.error(e);
      toast(e instanceof StorageError ? e.message : 'Draf gagal disimpan. Isianmu masih ada di editor.', 'err');
      return false;
    } finally {
      busy.current = false;
    }
  }, [ask, toast]);
}
