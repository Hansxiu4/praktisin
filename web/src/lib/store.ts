/* Keadaan dokumen per jenis selama tab terbuka (setara P.S di prototipe), ditambah id draf yang sedang dibuka.
   Draf disimpan di IndexedDB lewat lib/drafts; saat dokumen pertama kali dibaca di browser, draf yang terakhir dibuka
   untuk jenis itu dimuat secara asinkron. Data yang datang terlambat tidak pernah menimpa isian yang sudah diubah
   pengguna (touched), baik di editor maupun di hero beranda.
   Modul ini tidak memakai React; komponen berlangganan lewat useSyncExternalStore.
   Keadaan tidak pernah diubah di tempat: setiap perubahan membuat objek baru, sehingga
   referensi dari getState(id) bisa dipakai langsung sebagai snapshot dan dependensi memo. */
import { activeDraft, getDraft, legacyState, migrate, type DraftInfo, type DraftRecord } from '@/lib/drafts';
import { fresh } from '@/lib/documents/state';
import type { DocState } from '@/lib/documents/types';
import { withDefaults } from '@/lib/export/draft';
import { watchUnsaved } from '@/lib/unsaved';

const S: Record<string, DocState> = {};
const subs = new Set<() => void>();
let version = 0;

export const subscribe = (fn: () => void) => {
  subs.add(fn);
  return () => void subs.delete(fn);
};
export const emit = () => {
  version++;
  subs.forEach((f) => f());
};
export const getVersion = () => version;

/* ---------- pemuatan draf terakhir (asinkron) ---------- */

const READY = new Set<string>();
const BOOT: Record<string, Promise<void>> = {};
/** Pemberitahuan draf yang belum ditampilkan (sekali per pemuatan halaman):
    broken = draf terakhir rusak; repaired = sebagian tampilan diganti bawaan; skipped = draf tidak dibuka karena
    pengguna sudah mengetik. */
export type Notice = 'broken' | 'repaired' | 'skipped';
let NOTES: [Notice, string][] = [];
/** jenis dokumen yang drafnya dibuka dari Draf Saya selama pemuatan awal masih berjalan */
const OPENED = new Set<string>();
/** template yang dipilih (galeri, ?template=) sebelum draf selesai dimuat */
const PICK: Record<string, string> = {};

const browser = () => typeof window !== 'undefined';

/** Keadaan editor dari draf tersimpan. */
export const draftState = (id: string, d: DraftInfo, local = true): DocState => ({
  ...withDefaults(id, d.state!),
  saved: true,
  dirty: false,
  touched: true,
  loaded: true,
  draft: local ? d.id : undefined,
  draftAt: local ? d.updatedAt : undefined,
});

const boot = async (id: string) => {
  let d: DraftInfo | null | undefined = null;
  let local = true;
  try {
    await migrate();
    d = await getDraft(activeDraft(id));
  } catch {
    /* IndexedDB tidak bisa dipakai: tetap tampilkan draf lama dari localStorage (tanpa id, simpan akan memberi tahu) */
    d = legacyState(id);
    local = false;
  }
  const cur = S[id];
  if (OPENED.has(id)) { /* draf lain sudah dibuka dari Draf Saya */ }
  else if (d && !d.state) NOTES.push(['broken', id]);
  else if (d && cur && cur.touched) NOTES.push(['skipped', id]);
  else if (d) {
    let n = draftState(id, d, local);
    if (PICK[id] && PICK[id] !== n.tpl) n = { ...n, tpl: PICK[id], accent: null, font: null, dirty: true };
    S[id] = n;
    if (d.notice) NOTES.push(['repaired', id]);
    bumpGen(id);
  }
  delete PICK[id];
  READY.add(id);
  emit();
};

/** Draf terakhir untuk jenis id sudah selesai dibaca (atau tidak ada). Di server selalu true. */
export const isReady = (id: string) => !browser() || READY.has(id);
/** Mulai (sekali) dan tunggu pemuatan draf terakhir untuk jenis id. */
export const whenReady = (id: string): Promise<void> => {
  if (!browser()) return Promise.resolve();
  return (BOOT[id] ||= boot(id));
};
/** Ambil (sekali) pemberitahuan draf yang belum ditampilkan. */
export const takeNotices = (): [Notice, string][] => {
  const n = NOTES;
  NOTES = [];
  return n;
};
/** Catat template yang dipilih sebelum draf selesai dimuat, agar tidak tertimpa oleh draf itu. */
export const pickEarly = (id: string, tid: string) => {
  if (!isReady(id)) PICK[id] = tid;
};

/** Keadaan dokumen. Di browser, pembacaan pertama juga memulai pemuatan draf terakhir. */
export const getState = (id: string): DocState => {
  if (!S[id]) S[id] = fresh(id);
  if (browser() && !BOOT[id]) void whenReady(id);
  return S[id];
};

export const peekState = (id: string): DocState | undefined => S[id];

/* Generasi per dokumen: naik setiap kali keadaan diganti dari luar editor,
   sehingga editor dipasang ulang dengan data baru (setara P.edit di prototipe). */
const GEN: Record<string, number> = {};
export const getGen = (id: string) => GEN[id] || 0;
export const bumpGen = (id: string) => {
  GEN[id] = (GEN[id] || 0) + 1;
  emit();
};

/** Simpan objek keadaan baru tanpa memasang ulang editor. */
const put = (id: string, s: DocState) => {
  S[id] = s;
  emit();
};

/** Ganti seluruh keadaan dokumen dari luar editor (editor dipasang ulang). */
export const setState = (id: string, s: DocState) => {
  S[id] = s;
  bumpGen(id);
};
export const allStates = (): Readonly<Record<string, DocState>> => S;

/** Ubah sebagian keadaan (data, template, warna, ...) dan tandai ada perubahan. */
export const edit = (id: string, p: Partial<DocState>) => put(id, { ...getState(id), ...p, dirty: true, touched: true });

/** Tandai ada perubahan tanpa mengubah isi. */
export const touch = (id: string) => edit(id, {});

/** Pemberitahuan "draf dimuat" sudah ditangani. */
export const ackLoaded = (id: string) => {
  const s = getState(id);
  if (s.loaded) put(id, { ...s, loaded: false });
};

export const anyDirty = () => Object.values(S).some((s) => s.dirty);
/* dibaca UnloadGuard di semua halaman, termasuk yang tidak mengimpor modul ini */
watchUnsaved(anyDirty);

/** Draf r sudah tersimpan dari keadaan before. Bila isian berubah selama penyimpanan, tetap ditandai belum disimpan. */
export const markSaved = (id: string, r: Pick<DraftRecord, 'id' | 'updatedAt'>, before: DocState) => {
  const s = getState(id);
  put(id, { ...s, draft: r.id, draftAt: r.updatedAt, saved: true, touched: true, dirty: s === before ? false : s.dirty });
};

/** Buka draf dari Draf Saya sebagai dokumen aktif jenisnya (editor dipasang ulang). */
export const openDraft = (d: DraftInfo) => {
  OPENED.add(d.doc);
  if (d.notice) NOTES.push(['repaired', d.doc]);
  READY.add(d.doc);
  BOOT[d.doc] ||= Promise.resolve();
  setState(d.doc, { ...draftState(d.doc, d), loaded: false });
};

/** Draf dengan id itu (atau semua draf) tidak ada lagi: lepaskan dari dokumen aktif.
    Mengembalikan pasangan [jenis, sebelum, sesudah] untuk Urungkan (relinkDraft). */
export const forgetDraft = (draftId?: string): [string, DocState, DocState][] => {
  const out: [string, DocState, DocState][] = [];
  for (const k in S) {
    const o = S[k];
    if (draftId ? o.draft === draftId : o.draft || o.saved) {
      S[k] = { ...o, draft: undefined, draftAt: undefined, saved: false, dirty: true };
      out.push([k, o, S[k]]);
    }
  }
  emit();
  return out;
};

/** Urungkan forgetDraft: kembalikan keadaan yang belum berubah sejak dilepas. */
export const relinkDraft = (L: [string, DocState, DocState][]) => {
  for (const [k, before, after] of L) if (S[k] === after) S[k] = before;
  emit();
};
