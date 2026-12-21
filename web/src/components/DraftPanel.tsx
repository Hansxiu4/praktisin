'use client';
/* Jumlah draf di browser ini dan tombol hapus semua draf. */
import { useSyncExternalStore } from 'react';
import { draftKeys, getVersion, subscribe, wipeDrafts } from '@/lib/store';
import { useAsk } from './AskDialog';
import { Icon } from './Icon';
import { useToast } from './Toaster';

const noop = () => () => {};

export function DraftPanel() {
  const ask = useAsk();
  const toast = useToast();
  useSyncExternalStore(subscribe, getVersion, () => 0);
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const n = mounted ? draftKeys().length : 0;
  const wipe = async () => {
    const r = await ask('Hapus semua draf?', 'Draf yang tersimpan di browser ini akan dihapus permanen. PDF yang sudah diunduh tidak terpengaruh.', [['no', 'Batal', 'out'], ['ok', 'Hapus Semua Draf', 'dng']]);
    if (r === 'ok') {
      wipeDrafts();
      toast('Semua draf dihapus.');
    }
  };
  return (
    <div className="panel">
      <p id="dcount">{n ? <><b style={{ color: 'var(--ink)' }}>{n} draf</b> tersimpan di browser ini.</> : 'Tidak ada draf yang tersimpan di browser ini.'}</p>
      <button type="button" className="btn out sm" disabled={!n} onClick={wipe}><Icon name="trash-2" /> Hapus Semua Draf</button>
    </div>
  );
}
