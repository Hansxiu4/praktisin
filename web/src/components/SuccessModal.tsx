'use client';
/* Dialog sukses setelah PDF dibuat: unduh ulang, edit, dokumen baru, dan dokumen terkait. */
import { useRouter } from 'next/navigation';
import { carry, nextDocument } from '@/lib/actions';
import { docHref, getDoc } from '@/lib/documents/registry';
import type { DocState } from '@/lib/documents/types';
import { Icon } from './Icon';
import { useToast } from './Toaster';
import { Dialog, DialogClose, DialogContent, DialogTitle } from './ui/dialog';

/** PDF terakhir yang berhasil dibuat. */
export interface LastPdf { id: string; name: string; blob: Blob; pages: number; svg: string; land: boolean }

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  last: LastPdf | null;
  busy: boolean;
  onAgain: () => void;
  /** Ganti keadaan dokumen dengan opsi Urungkan. */
  onReplace: (id: string, n: DocState, msg: string) => void;
}

const kb = (n: number) => (n < 1e6 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1).replace('.', ',') + ' MB');

export function SuccessModal({ open, onOpenChange, last, busy, onAgain, onReplace }: Props) {
  const router = useRouter();
  const toast = useToast();
  const X = last ? getDoc(last.id) : null;
  const go = (id: string) => router.push(docHref(id));
  const close = () => onOpenChange(false);

  return (
    <Dialog open={open && !!last} onOpenChange={onOpenChange}>
      {last && X ? (
        <DialogContent id="ddone" aria-labelledby="dn-t">
          <DialogClose className="ib dx" aria-label="Tutup"><Icon name="x" /></DialogClose>
          <div className="done">
            <div className="vw">
              <div className={`sheet ${last.land ? 'land' : ''}`} style={{ width: '100%', maxWidth: 170 }} dangerouslySetInnerHTML={{ __html: last.svg }} />
            </div>
            <div className="tx">
              <span className="ring"><Icon name="check" /></span>
              <DialogTitle id="dn-t" style={{ fontSize: 26 }}>Dokumen berhasil dibuat!</DialogTitle>
              <p>Dokumenmu sudah siap digunakan.</p>
              <div className="fi">
                <Icon name="file-check" />
                <div><b>{last.name}</b><small>PDF, {kb(last.blob.size)}, {last.pages} halaman</small></div>
              </div>
              <div className="ac">
                <button type="button" className="btn pri" data-act="again" disabled={busy} aria-busy={busy || undefined} onClick={onAgain}>
                  {busy ? <><Icon name="loader-circle" className="spin" /> Menyiapkan…</> : <><Icon name="download" /> Unduh Ulang</>}
                </button>
                <button type="button" className="btn out" onClick={() => { close(); go(last.id); }}>Edit Dokumen</button>
                <button type="button" className="btn out" onClick={() => { close(); onReplace(last.id, nextDocument(last.id), 'Dokumen baru siap diisi.'); go(last.id); }}>Buat Dokumen Baru</button>
              </div>
            </div>
            <div className="rel">
              <h3>Lanjut buat dokumen terkait</h3>
              <div className="chips">
                {X.rel.map((r) => getDoc(r)).filter((r) => !!r).map((r) => (
                  <button key={r.id} type="button" className="chip" onClick={() => {
                    close();
                    if (carry(last.id, r.id)) setTimeout(() => toast('Data yang cocok sudah disalin dari dokumen sebelumnya.'), 300);
                    go(r.id);
                  }}>
                    <Icon name={r.icon} className="s" /> Buat {r.short}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
