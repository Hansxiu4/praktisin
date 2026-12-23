/* Banyak draf per jenis dokumen: daftar, simpan, ganti nama, hapus dengan Urungkan, dan migrasi draf lama.
   TypeScript murni, tanpa React. Data di IndexedDB (lib/drafts/db.ts); localStorage hanya untuk penunjuk kecil:
   - praktisin.draf.<doc>  draf lama (satu per jenis, sebelum IndexedDB). Tidak dihapus oleh migrasi, sebagai cadangan.
   - praktisin.migrasi     "1" setelah semua draf lama tersalin dan terbaca ulang identik.
   - praktisin.aktif.<doc> id draf yang terakhir dibuka untuk jenis itu.
   Draf lama disalin ke id tetap legacy-<doc>, sehingga migrasi aman diulang (juga di dua tab sekaligus):
   salinan hanya ditulis bila id itu belum ada dan draf itu belum pernah dihapus pengguna (nisan). */
import { getDoc } from '@/lib/documents/registry';
import type { DocState } from '@/lib/documents/types';
import type { DocData } from '@/lib/engine/doc';
import { portableState, repairState } from '@/lib/export/draft';
import { idbBackend, type DraftBackend, type DraftRecord } from './db';

export type { DraftRecord } from './db';

export const LEGACY_PREFIX = 'praktisin.draf.';
export const MIGRATED_KEY = 'praktisin.migrasi';
export const ACTIVE_PREFIX = 'praktisin.aktif.';
export const legacyId = (doc: string) => 'legacy-' + doc;

let backend: DraftBackend = idbBackend;
/** Ganti backend penyimpanan (uji unit). */
export const setBackend = (b: DraftBackend) => {
  backend = b;
  migrated = null;
};

/** Galat penyimpanan dengan pesan yang bisa ditampilkan. kind: penuh, diblokir/tidak tersedia, atau lainnya. */
export class StorageError extends Error {
  constructor(msg: string, readonly kind: 'full' | 'blocked' | 'other' = 'other') {
    super(msg);
  }
}

/** Pesan untuk galat penyimpanan saat menyimpan draf: penuh, ditolak, atau tidak tersedia. */
export const storageMessage = (e: unknown): string =>
  (e as { name?: string })?.name === 'QuotaExceededError'
    ? 'Penyimpanan browser penuh, jadi draf belum tersimpan. Hapus draf lama di Draf Saya atau perkecil gambar. Isianmu masih ada di editor.'
    : 'Browser ini tidak mengizinkan penyimpanan draf, jadi draf belum tersimpan. Isianmu masih ada di editor dan tetap bisa diunduh.';

/** Pesan singkat untuk tindakan di Draf Saya. */
export const actionMessage = (e: unknown): string =>
  e instanceof StorageError && e.kind === 'other' ? e.message
    : e instanceof StorageError && e.kind === 'full' ? 'Penyimpanan browser penuh. Hapus draf lama atau perkecil gambar, lalu coba lagi.'
      : 'Browser ini tidak mengizinkan penyimpanan draf.';

const wrap = async <T>(f: () => Promise<T>): Promise<T> => {
  try {
    return await f();
  } catch (e) {
    if (e instanceof StorageError) throw e;
    throw new StorageError(storageMessage(e), (e as { name?: string })?.name === 'QuotaExceededError' ? 'full' : 'blocked');
  }
};

const ls = (): Storage | null => {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
};
const lsGet = (k: string) => { try { return ls()?.getItem(k) ?? null; } catch { return null; } };
const lsSet = (k: string, v: string) => { try { ls()?.setItem(k, v); } catch { /* penunjuk saja, boleh gagal */ } };
const lsDel = (k: string) => { try { ls()?.removeItem(k); } catch { /* idem */ } };
const lsKeys = (p: string) => {
  try {
    const s = ls();
    const out: string[] = [];
    for (let i = 0; s && i < s.length; i++) { const k = s.key(i); if (k?.startsWith(p)) out.push(k); }
    return out;
  } catch {
    return [];
  }
};

const json = (v: unknown) => JSON.stringify(v ?? null);

/** Sidik teks draf lama untuk nisan (FNV-1a 32 bit ditambah panjang). */
const tomb = (raw: string) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) h = Math.imul(h ^ raw.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16) + ':' + raw.length;
};

/** Nama bawaan draf: nama berkas dokumen, mis. "Invoice INV-0042". */
export const autoName = (doc: string, data: unknown): string => {
  const D = getDoc(doc);
  if (!D) return doc;
  let n = '';
  try {
    if (data && typeof data === 'object' && !Array.isArray(data)) n = D.file(data as DocData).trim();
  } catch { /* data rusak */ }
  return n || D.short;
};

/** Draf yang sudah diperiksa: state null berarti rusak (raw berisi data mentahnya). notice: sebagian tampilan
    (tpl, paper, font) tidak tersedia lagi dan diganti bawaan di memori; data tersimpan baru berubah saat disimpan. */
export interface DraftInfo extends Omit<DraftRecord, 'state'> {
  state: DocState | null;
  raw: unknown;
  notice: boolean;
}

const info = (r: DraftRecord): DraftInfo => {
  const x = repairState(r.doc, r.state);
  return { ...r, state: x?.state ?? null, notice: !!x?.notice, raw: r.state };
};

/** Data mentah draf (untuk "Unduh Data Mentah"): teks aslinya bila draf lama tidak berupa JSON sah. */
export const rawText = (d: Pick<DraftInfo, 'raw'>) => (typeof d.raw === 'string' ? d.raw : JSON.stringify(d.raw, null, 2));

/* ---------- migrasi ---------- */

let migrated: Promise<void> | null = null;

const runMigration = async () => {
  let ok = true;
  for (const k of lsKeys(LEGACY_PREFIX)) {
    const doc = k.slice(LEGACY_PREFIX.length);
    const raw = lsGet(k);
    if (!getDoc(doc) || raw == null) continue;
    let state: unknown = raw;
    try { state = JSON.parse(raw); } catch { /* rusak: simpan teks aslinya */ }
    const now = Date.now();
    const data = state && typeof state === 'object' ? (state as { data?: unknown }).data : null;
    const rec: DraftRecord = { id: legacyId(doc), doc, name: autoName(doc, data), createdAt: now, updatedAt: now, state };
    if (await backend.adopt(rec, tomb(raw))) {
      const back = await backend.get(rec.id);
      if (!back || json(back.state) !== json(state)) ok = false;
    }
  }
  if (ok) lsSet(MIGRATED_KEY, '1');
};

/** Salin draf lama dari localStorage ke IndexedDB. Sekali per halaman; bila gagal, dicoba lagi pada panggilan berikutnya. */
export const migrate = (): Promise<void> => {
  if (!migrated) migrated = runMigration().catch((e) => { migrated = null; throw e; });
  return migrated;
};

/** Draf lama di localStorage (cadangan baca bila IndexedDB tidak bisa dipakai). */
export const legacyState = (doc: string): DraftInfo | null => {
  const raw = lsGet(LEGACY_PREFIX + doc);
  if (raw == null) return null;
  let v: unknown = raw;
  try { v = JSON.parse(raw); } catch { /* rusak */ }
  return info({ id: legacyId(doc), doc, name: getDoc(doc)?.short || doc, createdAt: 0, updatedAt: 0, state: v });
};

/* ---------- baca ---------- */

/** Migrasi yang gagal (mis. penyimpanan penuh) tidak menghalangi membaca draf yang sudah ada; pesannya ditampilkan
    oleh components/DraftNotices.tsx dan migrasi dicoba lagi pada kunjungan berikutnya. */
const tryMigrate = () => migrate().catch(() => undefined);

/** Semua draf, terbaru di atas. */
export const listDrafts = () => wrap(async () => {
  await tryMigrate();
  return (await backend.all()).map(info).sort((a, b) => b.updatedAt - a.updatedAt);
});

export const countDrafts = () => wrap(async () => {
  await tryMigrate();
  return (await backend.all()).length;
});

export const getDraft = (id: string) => wrap(async () => {
  await tryMigrate();
  const r = await backend.get(id);
  return r ? info(r) : undefined;
});

/** Bentuk nomor dokumen untuk dibandingkan: tanpa spasi di tepi, huruf besar-kecil dianggap sama. */
export const numberKey = (no: unknown): string => (typeof no === 'string' || typeof no === 'number' ? String(no).trim().toLowerCase() : '');

/** Batas menunggu draf dibaca saat mencari nomor yang terpakai. */
const NUMBERS_MS = 1500;

/** Nomor (numberKey) yang dipakai draf tersimpan berjenis doc, termasuk draf rusak yang nomornya masih terbaca.
    Bila draf tidak bisa dibaca atau penyimpanan tidak menjawab, hasilnya kosong: pengguna tidak pernah tertahan. */
export const usedNumbers = async (doc: string): Promise<Set<string>> => {
  let t: ReturnType<typeof setTimeout> | undefined;
  const read = async () => {
    await tryMigrate();
    return (await backend.all())
      .filter((r) => r.doc === doc)
      .map((r) => numberKey((r.state as { data?: { no?: unknown } | null } | null)?.data?.no))
      .filter(Boolean);
  };
  try {
    return new Set(await Promise.race([read(), new Promise<string[]>((ok) => { t = setTimeout(() => ok([]), NUMBERS_MS); })]));
  } catch {
    return new Set();
  } finally {
    clearTimeout(t);
  }
};

/** Id draf yang terakhir dibuka untuk jenis doc (bawaan: hasil migrasi draf lama). */
export const activeDraft = (doc: string) => lsGet(ACTIVE_PREFIX + doc) || legacyId(doc);
export const setActiveDraft = (doc: string, id: string) => lsSet(ACTIVE_PREFIX + doc, id);

/* ---------- tulis ---------- */

const uid = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

/** Draf baru dari keadaan dokumen. Selesai setelah tersimpan. */
export const createDraft = (doc: string, s: DocState, name?: string) => wrap(async () => {
  const now = Date.now();
  const r: DraftRecord = { id: uid(), doc, name: name?.trim() || autoName(doc, s.data), createdAt: now, updatedAt: now, state: portableState(s) };
  await backend.put(r);
  return r;
});

/** Perbarui draf r dengan keadaan s. Nama yang diganti pengguna dipertahankan; nama bawaan mengikuti isi. */
export const updateDraft = (r: DraftRecord, s: DocState) => wrap(async () => {
  const keepName = r.name !== autoName(r.doc, (r.state as { data?: unknown } | null)?.data);
  const n: DraftRecord = { ...r, name: keepName ? r.name : autoName(r.doc, s.data), updatedAt: Math.max(Date.now(), r.updatedAt + 1), state: portableState(s) };
  await backend.put(n);
  return n;
});

/** Draf tersimpan apa adanya (tanpa diperiksa), untuk dibandingkan sebelum menimpa. */
export const rawDraft = (id: string) => wrap(() => backend.get(id));

export const renameDraft = (id: string, name: string) => wrap(async () => {
  const r = await backend.get(id);
  if (!r) throw new StorageError('Draf ini sudah tidak ada.');
  const n = { ...r, name: name.trim() || autoName(r.doc, (r.state as { data?: unknown } | null)?.data) };
  await backend.put(n);
  return n;
});

/** Data untuk Urungkan setelah hapus. */
export interface Deleted {
  rec: DraftRecord;
  legacy: string | null;
}

/** Hapus draf. Draf hasil migrasi juga menghapus kunci lamanya, dan diberi nisan agar migrasi tidak memunculkannya lagi. */
export const deleteDraft = (id: string) => wrap(async (): Promise<Deleted | null> => {
  const rec = await backend.get(id);
  if (!rec) return null;
  const legacy = id === legacyId(rec.doc) ? lsGet(LEGACY_PREFIX + rec.doc) : null;
  await backend.remove(id, legacy != null ? tomb(legacy) : undefined);
  if (legacy != null) lsDel(LEGACY_PREFIX + rec.doc);
  return { rec, legacy };
});

export const undoDelete = (d: Deleted) => wrap(async () => {
  await backend.restore(d.rec);
  if (d.legacy != null) lsSet(LEGACY_PREFIX + d.rec.doc, d.legacy);
});

/** Hapus semua draf: IndexedDB, draf lama di localStorage, dan penunjuk draf aktif. */
export const wipeDrafts = () => wrap(async () => {
  /* kunci lama dihapus juga bila IndexedDB tidak bisa dipakai */
  [...lsKeys(LEGACY_PREFIX), ...lsKeys(ACTIVE_PREFIX)].forEach(lsDel);
  await backend.clear();
});
