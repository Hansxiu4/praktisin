/* Keadaan dokumen per jenis selama tab terbuka (setara P.S di prototipe) dan draf di localStorage.
   Modul ini tidak memakai React; komponen berlangganan lewat useSyncExternalStore.
   Keadaan tidak pernah diubah di tempat: setiap perubahan membuat objek baru, sehingga
   referensi dari getState(id) bisa dipakai langsung sebagai snapshot dan dependensi memo. */
import { fresh } from '@/lib/documents/state';
import { getDoc } from '@/lib/documents/registry';
import type { DocState } from '@/lib/documents/types';

export const DRAFT_PREFIX = 'praktisin.draf.';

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

const storage = (): Storage | null => {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
};

export const draftKeys = (): string[] => {
  const ls = storage();
  if (!ls) return [];
  try {
    return Object.keys(ls).filter((k) => k.startsWith(DRAFT_PREFIX));
  } catch {
    return [];
  }
};

const readDraft = (id: string): Partial<DocState> | null => {
  try {
    const v = storage()?.getItem(DRAFT_PREFIX + id);
    return v ? JSON.parse(v) : null;
  } catch {
    return null;
  }
};

/** Keadaan dokumen; memuat draf tersimpan bila ada (hanya di browser). */
export const getState = (id: string): DocState => {
  if (S[id]) return S[id];
  const f = fresh(id);
  const d = typeof window === 'undefined' ? null : readDraft(id);
  if (d && d.v === 1 && d.data && typeof d.data === 'object') {
    const D = getDoc(id);
    const tplOk = D?.tpls.some((t) => t.id === d.tpl);
    S[id] = {
      ...f,
      ...d,
      tpl: tplOk ? (d.tpl as string) : f.tpl,
      data: { ...fresh(id, true).data, ...d.data },
      show: { ...f.show, ...d.show },
      saved: true,
      dirty: false,
      touched: true,
      loaded: true,
    };
  } else S[id] = f;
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

export class SaveError extends Error {}

/** Simpan draf. Melempar SaveError dengan pesan yang bisa ditampilkan. */
export const saveDraft = (id: string) => {
  const s = getState(id);
  const { dirty: _d, saved: _s, loaded: _l, touched: _t, ...o } = s;
  void _d; void _s; void _l; void _t;
  try {
    const ls = storage();
    if (!ls) throw new Error('no-storage');
    ls.setItem(DRAFT_PREFIX + id, JSON.stringify(o));
  } catch (e) {
    throw new SaveError((e as Error)?.name === 'QuotaExceededError' ? 'Penyimpanan browser penuh. Hapus draf lama atau perkecil gambar.' : 'Browser ini tidak mengizinkan penyimpanan draf.');
  }
  put(id, { ...s, dirty: false, saved: true, touched: true });
};

/** Hapus semua draf di browser ini. */
export const wipeDrafts = () => {
  const ls = storage();
  draftKeys().forEach((k) => ls?.removeItem(k));
  for (const k in S) if (S[k].saved) S[k] = { ...S[k], saved: false, dirty: true };
  emit();
};
