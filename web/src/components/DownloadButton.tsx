'use client';
/* Tombol Unduh PDF dengan status "Menyiapkan…" selama PDF dibuat. */
import { Icon } from './Icon';

export function DownloadButton({ busy, onClick, className = 'btn pri', label = 'Unduh PDF' }: { busy: boolean; onClick: () => void; className?: string; label?: string }) {
  return (
    <button type="button" className={className} data-act="pdf" disabled={busy} aria-busy={busy || undefined} onClick={onClick}>
      {busy ? <><Icon name="loader-circle" className="spin" /> Menyiapkan…</> : <><Icon name="download" /> {label}</>}
    </button>
  );
}
