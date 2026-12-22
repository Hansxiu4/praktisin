'use client';
/* Tombol utama "Unduh PDF" dengan tombol panah untuk memilih format lain (PNG, JPG) atau berbagi.
   Format terakhir yang dipakai diingat per jenis dokumen; tombol utama tetap PDF. */
import { useSyncExternalStore } from 'react';
import { lastChoice, rememberChoice, type Choice } from '@/lib/export/formats';
import { canShareFiles } from './DownloadProvider';
import { DownloadButton } from './DownloadButton';
import { MenuButton, type MenuItem } from './MenuButton';

const noop = () => () => {};
const probe = () => canShareFiles([new File(['%PDF-'], 'cek.pdf', { type: 'application/pdf' })]);

export const FORMAT_ITEMS: MenuItem[] = [
  { key: 'pdf', icon: 'file-text', label: 'PDF', hint: 'format utama, siap cetak' },
  { key: 'png', icon: 'file-image', label: 'PNG Standar (150 dpi)', hint: 'tajam untuk layar' },
  { key: 'png300', icon: 'file-image', label: 'PNG Tinggi (300 dpi)', hint: 'untuk dicetak' },
  { key: 'jpg', icon: 'image', label: 'JPG', hint: 'ukuran kecil, cocok untuk WhatsApp' },
];
const SHARE_ITEMS: MenuItem[] = [
  { key: 'share-pdf', icon: 'share-2', label: 'Bagikan PDF', hint: 'kirim langsung, mis. ke WhatsApp', sep: true },
  { key: 'share-jpg', icon: 'share-2', label: 'Bagikan JPG', hint: 'kirim sebagai gambar' },
];

interface Props {
  id: string;
  busy: boolean;
  /** dipanggil dengan pilihan format; 'pdf' untuk tombol utama */
  onPick: (c: Choice) => void;
  className?: string;
  btnClass?: string;
  up?: boolean;
}

export function DownloadMenu({ id, busy, onPick, className = '', btnClass = 'btn pri sm', up }: Props) {
  const share = useSyncExternalStore(noop, probe, () => false);
  /* dibaca saat render agar tanda "terakhir dipakai" ikut berubah setelah memilih */
  const last = useSyncExternalStore(noop, () => lastChoice(id), () => null);
  const items = (share ? [...FORMAT_ITEMS, ...SHARE_ITEMS] : FORMAT_ITEMS).map((x) => (x.key === last ? { ...x, mark: 'terakhir' } : x));
  const pick = (k: string) => {
    rememberChoice(id, k as Choice);
    onPick(k as Choice);
  };
  return (
    <div className={`dlsplit ${className}`.trim()}>
      <DownloadButton className={btnClass} busy={busy} onClick={() => pick('pdf')} />
      <MenuButton className={`${btnClass} dlarr`} label="Pilihan format unduhan" title="Unduh atau bagikan sebagai" items={items}
        onSelect={pick} initial={last} disabled={busy} up={up} />
    </div>
  );
}
