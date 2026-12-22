'use client';
/* Jumlah draf di browser ini dan tombol hapus semua draf (IndexedDB dan draf lama di localStorage). */
import Link from 'next/link';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { countDrafts, StorageError, wipeDrafts } from '@/lib/drafts';
import { emit, forgetDraft, getVersion, subscribe } from '@/lib/store';
import { useAsk } from './AskDialog';
import { Icon } from './Icon';
import { useToast } from './Toaster';

export function DraftPanel() {
  const ask = useAsk();
  const toast = useToast();
  const v = useSyncExternalStore(subscribe, getVersion, () => 0);
  /* null: belum terbaca; -1: penyimpanan tidak bisa dibaca */
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    countDrafts().then((c) => { if (live) setN(c); }, () => { if (live) setN(-1); });
    return () => { live = false; };
  }, [v]);
  const wipe = async () => {
    const r = await ask('Hapus semua draf?', 'Semua draf yang tersimpan di browser ini, termasuk salinan draf lama, akan dihapus permanen. PDF yang sudah diunduh tidak terpengaruh.', [['no', 'Batal', 'out'], ['ok', 'Hapus Semua Draf', 'dng']]);
    if (r !== 'ok') return;
    try {
      await wipeDrafts();
      forgetDraft();
      toast('Semua draf dihapus.');
    } catch (e) {
      if (!(e instanceof StorageError)) console.error(e);
      toast('Sebagian draf gagal dihapus karena penyimpanan browser tidak bisa dipakai. Coba lagi, atau hapus data situs di pengaturan browser.', 'err');
    } finally {
      emit();
    }
  };
  return (
    <div className="panel">
      <p id="dcount">
        {n === null ? 'Membaca draf di browser ini…'
          : n > 0 ? <><b style={{ color: 'var(--ink)' }}>{n} draf</b> tersimpan di browser ini. <Link className="lnk" style={{ display: 'inline', textDecoration: 'underline' }} href="/draf/">Lihat Draf Saya</Link></>
          : n < 0 ? 'Penyimpanan draf di browser ini tidak bisa dibaca.' : 'Tidak ada draf yang tersimpan di browser ini.'}
      </p>
      <button type="button" className="btn out sm" disabled={!n} onClick={wipe}><Icon name="trash-2" /> Hapus Semua Draf</button>
    </div>
  );
}
