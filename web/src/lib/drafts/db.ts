/* Penyimpanan draf berbasis IndexedDB (basis data "praktisin", versi skema 1), ditulis sendiri tanpa dependensi.
   Store "drafts" (keyPath "id", indeks "doc" dan "updatedAt") berisi DraftRecord; store "meta" berisi nisan draf
   hasil migrasi yang sudah dihapus pengguna, agar migrasi yang diulang tidak memunculkannya lagi.
   Setiap fungsi tulis baru selesai setelah transaksi benar-benar selesai (oncomplete). */

/** Satu draf. state adalah keadaan dokumen versi 1 (sama dengan isi file .praktisin.json); untuk draf lama
    yang rusak, state berisi data mentah apa adanya (bisa berupa teks JSON yang tidak sah). */
export interface DraftRecord {
  id: string;
  doc: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  state: unknown;
}

/** Operasi penyimpanan yang dipakai lib/drafts. Implementasi lain (memori) dipakai di uji unit. */
export interface DraftBackend {
  all(): Promise<DraftRecord[]>;
  get(id: string): Promise<DraftRecord | undefined>;
  put(r: DraftRecord): Promise<void>;
  /** Tulis r hanya bila id itu belum ada dan tidak ada nisan bernilai tomb (atomik). true bila ditulis. */
  adopt(r: DraftRecord, tomb: string): Promise<boolean>;
  /** Hapus draf; bila tomb diberikan, simpan nisannya dalam transaksi yang sama. */
  remove(id: string, tomb?: string): Promise<void>;
  /** Tulis kembali draf yang baru dihapus (Urungkan) dan buang nisannya. */
  restore(r: DraftRecord): Promise<void>;
  clear(): Promise<void>;
}

const NAME = 'praktisin';
const DRAFTS = 'drafts';
const META = 'meta';

const req = <T>(r: IDBRequest<T>) => new Promise<T>((ok, no) => {
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});

/** Selesai saat transaksi tersimpan; galat (mis. QuotaExceededError) diteruskan apa adanya. */
const done = (t: IDBTransaction) => new Promise<void>((ok, no) => {
  t.oncomplete = () => ok();
  t.onabort = () => no(t.error || new DOMException('Transaksi dibatalkan', 'AbortError'));
  t.onerror = (e) => e.preventDefault();
});

let opening: Promise<IDBDatabase> | null = null;
const open = (): Promise<IDBDatabase> => {
  if (!opening) {
    opening = new Promise<IDBDatabase>((ok, no) => {
      if (typeof indexedDB === 'undefined') return no(new DOMException('IndexedDB tidak tersedia', 'NotSupportedError'));
      const r = indexedDB.open(NAME, 1);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains(DRAFTS)) {
          const s = db.createObjectStore(DRAFTS, { keyPath: 'id' });
          s.createIndex('doc', 'doc');
          s.createIndex('updatedAt', 'updatedAt');
        }
        if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: 'k' });
      };
      r.onsuccess = () => {
        const db = r.result;
        /* versi lain di tab lain ingin memperbarui skema: lepaskan koneksi */
        db.onversionchange = () => { db.close(); opening = null; };
        ok(db);
      };
      r.onerror = () => no(r.error);
      r.onblocked = () => no(new DOMException('Basis data draf sedang dipakai versi lain', 'InvalidStateError'));
    }).catch((e) => {
      opening = null;
      throw e;
    });
  }
  return opening;
};

/** Jalankan f dalam satu transaksi; selesai setelah transaksi tersimpan. Galat sinkron dari f juga membatalkannya. */
const tx = async <T>(stores: string[], mode: IDBTransactionMode, f: (t: IDBTransaction) => Promise<T> | T): Promise<T> => {
  const db = await open();
  const t = db.transaction(stores, mode);
  const end = done(t);
  let out: T;
  try {
    out = await f(t);
  } catch (e) {
    try { t.abort(); } catch { /* sudah selesai */ }
    end.catch(() => {});
    throw e;
  }
  await end;
  return out;
};

const tombKey = (id: string) => 'nisan.' + id;

export const idbBackend: DraftBackend = {
  all: () => tx([DRAFTS], 'readonly', (t) => req(t.objectStore(DRAFTS).getAll() as IDBRequest<DraftRecord[]>)),
  get: (id) => tx([DRAFTS], 'readonly', (t) => req(t.objectStore(DRAFTS).get(id) as IDBRequest<DraftRecord | undefined>)),
  put: (r) => tx([DRAFTS], 'readwrite', (t) => void t.objectStore(DRAFTS).put(r)),
  adopt: (r, tomb) => tx([DRAFTS, META], 'readwrite', async (t) => {
    const [have, grave] = await Promise.all([
      req(t.objectStore(DRAFTS).getKey(r.id)),
      req(t.objectStore(META).get(tombKey(r.id)) as IDBRequest<{ v?: string } | undefined>),
    ]);
    if (have !== undefined || grave?.v === tomb) return false;
    t.objectStore(DRAFTS).add(r);
    return true;
  }),
  remove: (id, tomb) => tx([DRAFTS, META], 'readwrite', (t) => {
    t.objectStore(DRAFTS).delete(id);
    if (tomb !== undefined) t.objectStore(META).put({ k: tombKey(id), v: tomb });
  }),
  restore: (r) => tx([DRAFTS, META], 'readwrite', (t) => {
    t.objectStore(DRAFTS).put(r);
    t.objectStore(META).delete(tombKey(r.id));
  }),
  clear: () => tx([DRAFTS, META], 'readwrite', (t) => {
    t.objectStore(DRAFTS).clear();
    t.objectStore(META).clear();
  }),
};
