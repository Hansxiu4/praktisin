'use client';
/* Halaman Draf Saya: semua draf di browser ini, terbaru di atas. Buka, Ganti Nama, Gandakan (nomor berikutnya),
   Ekspor, dan Hapus dengan Urungkan. Draf rusak hanya bisa diunduh sebagai data mentah atau dihapus. */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { freeNumber, nextNumber } from '@/lib/actions';
import { actionMessage, autoName, createDraft, deleteDraft, getDraft, listDrafts, rawText, renameDraft, setActiveDraft, StorageError, undoDelete, usedNumbers, type DraftInfo } from '@/lib/drafts';
import { docHref, getDoc } from '@/lib/documents/registry';
import { fileName } from '@/lib/documents/state';
import { DRAFT_EXT, exportDraft } from '@/lib/export/draft';
import { saveBlob } from '@/lib/export/save';
import { forgetDraft, openDraft, peekState, relinkDraft } from '@/lib/store';
import { useAsk } from './AskDialog';
import { DocIcon } from './DocIcon';
import { Icon } from './Icon';
import { useToast } from './Toaster';
import { useSaveDraft } from './useSaveDraft';

const when = (t: number) => new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(t);
const custOf = (d: DraftInfo) => {
  const x = d.state?.data;
  const v = x && (x.custCo || x.cust);
  return typeof v === 'string' ? v.trim() : '';
};

export function DraftList() {
  const [list, setList] = useState<DraftInfo[] | null>(null);
  const [err, setErr] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const ask = useAsk();
  const toast = useToast();
  const router = useRouter();
  const save = useSaveDraft();
  /* naik setiap kali daftar perlu dibaca ulang */
  const [tick, setTick] = useState(0);
  const load = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let live = true;
    listDrafts().then((L) => {
      if (!live) return;
      setList(L);
      setErr('');
    }, (e) => {
      if (!live) return;
      setList([]);
      setErr(e instanceof StorageError ? 'Draf di browser ini tidak bisa dibaca. Browser mungkin memblokir penyimpanan situs (misalnya mode privat).' : 'Draf gagal dibaca.');
    });
    return () => { live = false; };
  }, [tick]);

  /* draf bisa berubah dari tab lain */
  useEffect(() => {
    addEventListener('focus', load);
    return () => removeEventListener('focus', load);
  }, [load]);

  const fail = (e: unknown) => {
    if (!(e instanceof StorageError)) console.error(e);
    toast(actionMessage(e), 'err');
  };

  const open = async (d: DraftInfo) => {
    const D = getDoc(d.doc)!;
    const cur = peekState(d.doc);
    if (cur?.dirty) {
      const r = await ask('Buka draf ini?', `${D.short} yang sedang kamu kerjakan punya perubahan yang belum disimpan. Bila draf ini dibuka tanpa menyimpan, perubahan itu hilang.`, [
        ['no', 'Batal', 'out'], ['go', 'Buka Tanpa Menyimpan', 'dng'], ['save', 'Simpan lalu Buka', 'pri'],
      ]);
      if (r === 'save') { if (!(await save(d.doc))) return; }
      else if (r !== 'go') return;
    }
    try {
      const fresh = await getDraft(d.id);
      if (!fresh?.state) throw new StorageError('Draf ini sudah tidak ada atau rusak.');
      openDraft(fresh);
      setActiveDraft(d.doc, d.id);
      router.push(docHref(D));
      toast(`Draf “${fresh.name}” dibuka.`);
    } catch (e) {
      fail(e);
      load();
    }
  };

  const rename = async (d: DraftInfo, name: string) => {
    setRenaming(null);
    if (name.trim() === d.name) return;
    try {
      await renameDraft(d.id, name);
      toast('Nama draf diganti.');
    } catch (e) { fail(e); }
    load();
  };

  /* satu per satu: klik ganda tidak boleh membaca daftar nomor sebelum salinan pertama tersimpan */
  const copying = useRef(false);
  const duplicate = async (d: DraftInfo) => {
    if (!d.state || copying.current) return;
    copying.current = true;
    const data = { ...d.state.data };
    if (typeof data.no === 'string' && data.no) data.no = freeNumber(nextNumber(data.no), await usedNumbers(d.doc));
    const custom = d.name !== autoName(d.doc, d.state.data);
    try {
      const r = await createDraft(d.doc, { ...d.state, data }, custom ? d.name + ' (salinan)' : undefined);
      toast(`Draf digandakan sebagai “${r.name}”.`);
    } catch (e) { fail(e); } finally { copying.current = false; }
    load();
  };

  const exp = (d: DraftInfo) => {
    if (!d.state) return;
    const name = fileName(d.doc, d.state.data).replace(/\.pdf$/, DRAFT_EXT);
    saveBlob(name, new Blob([exportDraft(d.doc, d.state)], { type: 'application/json' }));
    toast('Draf diekspor ke file ' + name + '.');
  };

  const raw = (d: DraftInfo) => {
    const name = `Draf rusak ${getDoc(d.doc)?.short || d.doc} (${d.id}).json`;
    saveBlob(name, new Blob([rawText(d)], { type: 'application/json' }));
    toast('Data mentah diunduh ke file ' + name + '.');
  };

  const remove = async (d: DraftInfo) => {
    try {
      const u = await deleteDraft(d.id);
      const links = forgetDraft(d.id);
      load();
      if (u) toast(`Draf “${d.name}” dihapus.`, 'info', ['Urungkan', () => {
        undoDelete(u).then(() => { relinkDraft(links); toast('Draf dikembalikan.'); }, fail).finally(() => void load());
      }]);
    } catch (e) {
      fail(e);
      load();
    }
  };

  if (!list) return <p className="dl-wait" role="status">Membaca draf di browser ini…</p>;

  return (
    <div className="dl-wrap">
      {err ? <p className="dl-err" role="alert"><Icon name="circle-alert" /> {err}</p> : null}
      {!list.length && !err ? (
        <div className="dl-empty">
          <h2>Belum ada draf</h2>
          <p>Draf muncul di sini setelah kamu menekan Simpan Draf di editor dokumen.</p>
          <Link className="btn pri" href="/dokumen/">Pilih Dokumen <Icon name="arrow-right" className="go" /></Link>
        </div>
      ) : (
        <ul className="dl" aria-label="Daftar draf">
          {list.map((d) => {
            const D = getDoc(d.doc);
            const cust = custOf(d);
            return (
              <li key={d.id} className={`dlr ${d.state ? '' : 'bad'}`} data-draft={d.id}>
                {D ? <DocIcon doc={D} size="s" /> : null}
                <div className="dlt">
                  {renaming === d.id ? (
                    <RenameForm name={d.name} onDone={(n) => (n === null ? setRenaming(null) : void rename(d, n))} />
                  ) : (
                    <h2>{d.name}</h2>
                  )}
                  <p>
                    {d.name !== D?.short ? <span>{D?.short || d.doc}</span> : null}
                    {cust ? <span>{cust}</span> : null}
                    <span>{d.updatedAt ? 'Diubah ' + when(d.updatedAt) : 'Draf lama'}</span>
                  </p>
                  {!d.state ? <p className="dlbad"><Icon name="circle-alert" /> Draf ini rusak dan tidak bisa dibuka. Unduh data mentahnya bila masih diperlukan.</p> : null}
                </div>
                <div className="dla">
                  {d.state ? (
                    <>
                      <button type="button" className="btn pri sm" onClick={() => void open(d)} aria-label={`Buka ${d.name}`}><Icon name="folder-open" /> Buka</button>
                      <button type="button" className="btn out sm" onClick={() => setRenaming(d.id)} aria-label={`Ganti nama ${d.name}`}><Icon name="pencil" /> Ganti Nama</button>
                      <button type="button" className="btn out sm" onClick={() => void duplicate(d)} aria-label={`Gandakan ${d.name}`}><Icon name="copy" /> Gandakan</button>
                      <button type="button" className="btn out sm" onClick={() => exp(d)} aria-label={`Ekspor ${d.name}`}><Icon name="file-down" /> Ekspor</button>
                    </>
                  ) : (
                    <button type="button" className="btn out sm" onClick={() => raw(d)} aria-label={`Unduh data mentah ${d.name}`}><Icon name="download" /> Unduh Data Mentah</button>
                  )}
                  <button type="button" className="btn out sm" onClick={() => void remove(d)} aria-label={`Hapus ${d.name}`}><Icon name="trash-2" /> Hapus</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function RenameForm({ name, onDone }: { name: string; onDone: (n: string | null) => void }) {
  const [v, setV] = useState(name);
  return (
    <form className="dlrn" onSubmit={(e) => { e.preventDefault(); onDone(v); }}>
      <input type="text" value={v} maxLength={120} aria-label="Nama draf" autoFocus onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') onDone(null); }} />
      <button type="submit" className="btn pri sm">Simpan</button>
      <button type="button" className="btn out sm" onClick={() => onDone(null)}>Batal</button>
    </form>
  );
}
