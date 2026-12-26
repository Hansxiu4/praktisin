'use client';
/* Dialog sukses setelah berkas (PDF, PNG, JPG) dibuat: format, ukuran, unduh ulang format yang sama,
   edit, dokumen baru, dan dokumen terkait. */
import { useRouter } from 'next/navigation';
import { carryState, nextDocument } from '@/lib/actions';
import { docHref, getDoc } from '@/lib/documents/registry';
import { usedNumbers } from '@/lib/drafts';
import type { DocState } from '@/lib/documents/types';
import { getState, setState, whenReady } from '@/lib/store';
import { IMAGE, type Fmt } from '@/lib/export/formats';
import { titipPdf } from '@/lib/tools/titipan';
import { useAsk } from './AskDialog';
import { Icon } from './Icon';
import { useToast } from './Toaster';
import { Dialog, DialogClose, DialogContent, DialogTitle } from './ui/dialog';
import { useSaveDraft } from './useSaveDraft';

/** Berkas terakhir yang berhasil dibuat. */
export interface LastFile {
  id: string;
  name: string;
  /** berkas yang diunduh (PDF, gambar, atau ZIP) */
  blob: Blob;
  /** satu berkas per halaman, untuk dibagikan */
  files: File[];
  pages: number;
  svg: string;
  land: boolean;
  fmt: Fmt;
  dpi: number;
  /** jumlah gambar di dalam ZIP (0 bila bukan ZIP) */
  count: number;
  /** berkas siap dibagikan tetapi perlu ketukan ulang */
  share?: boolean;
  /** pengguna memilih Tetap Unduh walau masih ada data contoh */
  sample?: boolean;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  last: LastFile | null;
  busy: boolean;
  onAgain: () => void;
  /** Ganti keadaan dokumen dengan opsi Urungkan. */
  onReplace: (id: string, n: DocState, msg: string) => void;
}

/** Penerima dokumen dalam peringatan data contoh, bila bukan pelanggan. */
const PENERIMA: Record<string, string> = { cv: 'perekrut', lamaran: 'perekrut', sertifikat: 'penerimanya', resmi: 'penerimanya' };

const kb = (n: number) => (n < 1e6 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1).replace('.', ',') + ' MB');

/** Ringkasan berkas, mis. "PDF, 12 KB, 1 halaman" atau "ZIP berisi 3 gambar JPG 150 dpi, 1,2 MB, 3 halaman". */
export const describe = (l: Pick<LastFile, 'fmt' | 'dpi' | 'count' | 'pages' | 'blob' | 'files'>, shared = false) => {
  const f = l.fmt === 'pdf' ? 'PDF' : `${IMAGE[l.fmt].label} ${l.dpi} dpi`;
  const what = l.count ? (shared ? `${l.count} gambar ${f}` : `ZIP berisi ${l.count} gambar ${f}`) : f;
  const size = shared ? l.files.reduce((s, x) => s + x.size, 0) : l.blob.size;
  return `${what}, ${kb(size)}, ${l.pages} halaman`;
};


export function SuccessModal({ open, onOpenChange, last, busy, onAgain, onReplace }: Props) {
  const router = useRouter();
  const toast = useToast();
  const ask = useAsk();
  const save = useSaveDraft();
  const X = last ? getDoc(last.id) : null;
  const go = (id: string) => router.push(docHref(id));
  const close = () => onOpenChange(false);

  /** Dokumen terkait dari dokumen asal (asal dan drafnya tidak pernah diubah):
      - asal tanpa data asli untuk disalin: buka tujuan apa adanya;
      - tujuan belum pernah diisi: isi formulir kosong dengan data yang cocok;
      - tujuan sudah berisi (draf tersimpan): dokumen BARU dari nextDocument tujuan tanpa id draf, draf lama tetap;
      - tujuan punya perubahan belum disimpan: tanya dulu (simpan lalu buat baru, buat tanpa menyimpan, batal). */
  const related = async (from: string, to: string, short: string) => {
    close();
    await whenReady(to);
    const t = getState(to);
    if (!carryState(from, to)) return go(to);
    if (!t.touched) {
      const n = carryState(from, to, await usedNumbers(to));
      if (n) setState(to, n);
      setTimeout(() => toast('Data yang cocok sudah disalin dari dokumen sebelumnya.'), 300);
      return go(to);
    }
    if (t.dirty) {
      const r = await ask(`${short} belum disimpan`, `Ada perubahan pada ${short.toLowerCase()} yang belum disimpan. Simpan dulu agar tidak hilang, lalu buat ${short.toLowerCase()} baru dari dokumen ini?`, [
        ['no', 'Batal', 'out'], ['skip', 'Buat Tanpa Menyimpan', 'out'], ['save', 'Simpan lalu Buat Baru', 'pri'],
      ]);
      if (r === 'save') {
        if (!(await save(to))) return;
      } else if (r !== 'skip') return;
    }
    const used = await usedNumbers(to);
    const before = getState(to);
    const n = carryState(from, to, used);
    if (!n) return go(to);
    setState(to, n);
    setTimeout(() => toast('Dokumen baru dibuat dari data sebelumnya. Draf lama tidak berubah.', 'info', ['Urungkan', () => setState(to, before)], docHref(to)), 300);
    go(to);
  };

  /** Buat Dokumen Baru: nomor berikutnya yang belum dipakai draf tersimpan. */
  const another = async (id: string) => {
    close();
    const used = await usedNumbers(id);
    onReplace(id, nextDocument(id, used), 'Dokumen baru siap diisi.');
    go(id);
  };

  /** PDF dibawa lewat memori; daftar Gabung PDF menyimpannya selama tab terbuka. */
  const merge = (l: LastFile) => {
    titipPdf({ file: l.files[0], contoh: !!l.sample });
    close();
    router.push('/tools/gabung-pdf/');
  };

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
              <DialogTitle id="dn-t" style={{ fontSize: 26 }}>{last.share ? 'Dokumen siap dibagikan' : 'Dokumen berhasil dibuat!'}</DialogTitle>
              <p>{last.share ? 'Ketuk Bagikan Sekarang untuk mengirimnya, misalnya ke WhatsApp.' : last.sample ? `Dokumen ini masih memuat data contoh. Jangan dikirim ke ${PENERIMA[last.id] ?? 'pelanggan'}.` : 'Dokumenmu sudah siap digunakan.'}</p>
              <div className="fi">
                <Icon name={last.fmt === 'pdf' ? 'file-check' : 'file-image'} />
                <div><b>{last.share && last.files.length > 1 ? `${last.files.length} gambar` : last.share ? last.files[0].name : last.name}</b><small id="dn-meta">{describe(last, last.share)}</small></div>
              </div>
              <div className="ac">
                <button type="button" className="btn pri" data-act="again" disabled={busy} aria-busy={busy || undefined} onClick={onAgain}>
                  {busy ? <><Icon name="loader-circle" className="spin" /> Menyiapkan…</> : last.share ? <><Icon name="share-2" /> Bagikan Sekarang</> : <><Icon name="download" /> Unduh Ulang</>}
                </button>
                <button type="button" className="btn out" onClick={() => { close(); go(last.id); }}>Edit Dokumen</button>
                <button type="button" className="btn out" onClick={() => void another(last.id)}>Buat Dokumen Baru</button>
                {last.fmt === 'pdf' ? <button type="button" className="btn out" style={{ gridColumn: '1/-1' }} onClick={() => merge(last)}><Icon name="files" /> Gabung dengan PDF Lain</button> : null}
              </div>
            </div>
            <div className="rel">
              <h3>Lanjut buat dokumen terkait</h3>
              <div className="chips">
                {X.rel.map((r) => getDoc(r)).filter((r) => !!r).map((r) => (
                  <button key={r.id} type="button" className="chip" onClick={() => void related(last.id, r.id, r.short)}>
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
