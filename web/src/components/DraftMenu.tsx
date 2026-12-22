'use client';
/* Menu draf di samping "Simpan Draf": ekspor keadaan dokumen ke file .praktisin.json dan impor kembali
   (dengan validasi dan Urungkan). */
import { useRef } from 'react';
import { fileName } from '@/lib/documents/state';
import { DRAFT_EXT, DraftError, exportDraft, readDraftFile } from '@/lib/export/draft';
import { saveBlob } from '@/lib/export/save';
import { getState } from '@/lib/store';
import { useDownload } from './DownloadProvider';
import { MenuButton, type MenuItem } from './MenuButton';
import { useToast } from './Toaster';

const ITEMS: MenuItem[] = [
  { key: 'export', icon: 'file-down', label: 'Ekspor Draf', hint: `simpan cadangan sebagai file ${DRAFT_EXT}` },
  { key: 'import', icon: 'file-up', label: 'Impor Draf', hint: 'muat dari file cadangan' },
];

export function DraftMenu({ id }: { id: string }) {
  const toast = useToast();
  const { replace } = useDownload();
  const input = useRef<HTMLInputElement>(null);

  const onSelect = (k: string) => {
    if (k === 'import') {
      input.current?.click();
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
      <MenuButton className="btn out sm drarr" label="Opsi draf lainnya" title="Cadangan draf" icon="ellipsis-vertical" items={ITEMS} onSelect={onSelect} />
      <input ref={input} type="file" id="f-draf" accept=".json,application/json" hidden aria-label="Pilih file draf untuk diimpor" onChange={onFile} />
    </>
  );
}
