'use client';
/* Menu draf di samping "Simpan Draf": simpan sebagai draf baru, buka Draf Saya, ekspor keadaan dokumen ke file
   .praktisin.json dan impor kembali (dengan validasi dan Urungkan; impor melepas id draf, jadi simpan berikutnya
   membuat draf baru). */
import { useRouter } from 'next/navigation';
import { useRef } from 'react';
import { fileName } from '@/lib/documents/state';
import { DRAFT_EXT, DraftError, exportDraft, readDraftFile } from '@/lib/export/draft';
import { saveBlob } from '@/lib/export/save';
import { getState } from '@/lib/store';
import { useDownload } from './DownloadProvider';
import { useConfirmLeave } from './LeaveGuard';
import { MenuButton, type MenuItem } from './MenuButton';
import { useToast } from './Toaster';
import { useSaveDraft } from './useSaveDraft';

const ITEMS: MenuItem[] = [
  { key: 'new', icon: 'save', label: 'Simpan sebagai Draf Baru', hint: 'draf yang sedang dibuka tidak berubah' },
  { key: 'list', icon: 'folder-open', label: 'Draf Saya', hint: 'lihat dan buka semua draf di browser ini' },
  { key: 'export', icon: 'file-down', label: 'Ekspor Draf', hint: `simpan cadangan sebagai file ${DRAFT_EXT}`, sep: true },
  { key: 'import', icon: 'file-up', label: 'Impor Draf', hint: 'muat dari file cadangan' },
];

export function DraftMenu({ id }: { id: string }) {
  const toast = useToast();
  const router = useRouter();
  const save = useSaveDraft();
  const leave = useConfirmLeave();
  const { replace } = useDownload();
  const input = useRef<HTMLInputElement>(null);

  const onSelect = async (k: string) => {
    if (k === 'import') {
      input.current?.click();
      return;
    }
    if (k === 'new') {
      await save(id, true);
      return;
    }
    if (k === 'list') {
      if (await leave(id)) router.push('/draf/');
      return;
    }
    const S = getState(id);
    const name = fileName(id, S.data).replace(/\.pdf$/, DRAFT_EXT);
    saveBlob(name, new Blob([exportDraft(id, S)], { type: 'application/json' }));
    toast('Draf diekspor ke file ' + name + '.');
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      replace(id, await readDraftFile(id, f), 'Draf diimpor dari file.');
    } catch (err) {
      if (!(err instanceof DraftError)) console.error(err);
      toast(err instanceof DraftError ? err.message : 'File draf gagal dibaca.', 'err');
    }
  };

  return (
    <>
      <MenuButton className="btn out sm drarr" label="Opsi draf lainnya" title="Draf" icon="ellipsis-vertical" items={ITEMS} onSelect={(k) => void onSelect(k)} />
      <input ref={input} type="file" id="f-draf" accept=".json,application/json" hidden aria-label="Pilih file draf untuk diimpor" onChange={onFile} />
    </>
  );
}
