/* Banyak draf (lib/drafts) dan pemuatan draf terakhir (lib/store), dengan backend memori pengganti IndexedDB
   dan localStorage tiruan. Perilaku IndexedDB asli diuji di tests/e2e/draf.spec.ts. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DOCS } from '@/lib/documents/registry';
import { fresh } from '@/lib/documents/state';
import type { DraftBackend, DraftRecord } from '@/lib/drafts/db';
import {
  activeDraft, countDrafts, createDraft, deleteDraft, getDraft, LEGACY_PREFIX, legacyId, listDrafts, migrate, MIGRATED_KEY,
  rawText, renameDraft, setActiveDraft, setBackend, StorageError, undoDelete, updateDraft, wipeDrafts,
} from '@/lib/drafts';
import { checkState, DraftError, importDraft, portableState } from '@/lib/export/draft';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

/** localStorage tiruan dengan API Storage standar. */
class Mem implements Storage {
  m = new Map<string, string>();
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
}

/** Backend memori. fail: nama operasi -> galat yang dilempar (sekali atau terus). */
const memory = () => {
  const rows = new Map<string, DraftRecord>();
  const tombs = new Map<string, string>();
  const c = <T>(v: T): T => structuredClone(v);
  const B = {
    rows, tombs, fail: null as null | ((op: string) => void), delay: null as null | Promise<void>,
    all: async () => [...rows.values()].map(c),
    get: async (id: string) => { if (B.delay) await B.delay; return rows.has(id) ? c(rows.get(id)!) : undefined; },
    put: async (r: DraftRecord) => { B.fail?.('put'); rows.set(r.id, c(r)); },
    adopt: async (r: DraftRecord, t: string) => {
      B.fail?.('adopt');
      if (rows.has(r.id) || tombs.get(r.id) === t) return false;
      rows.set(r.id, c(r));
      return true;
    },
    remove: async (id: string, t?: string) => { B.fail?.('remove'); rows.delete(id); if (t !== undefined) tombs.set(id, t); },
    restore: async (r: DraftRecord) => { rows.set(r.id, c(r)); tombs.delete(r.id); },
    clear: async () => { rows.clear(); tombs.clear(); },
  };
  return B satisfies DraftBackend;
};

let ls: Mem;
let db: ReturnType<typeof memory>;
beforeEach(() => {
  ls = new Mem();
  db = memory();
  vi.stubGlobal('window', { localStorage: ls });
  setBackend(db);
});
afterEach(() => vi.unstubAllGlobals());

/** Draf lama satu jenis dokumen, dengan logo (atau foto) dan font lora, seperti disimpan versi sebelumnya. */
const old = (doc: string) => {
  const D = DOCS.find((x) => x.id === doc)!;
  const img = D.form.flatMap((s) => s.f).find((f) => f.t === 'image')!.k;
  const s = portableState(fresh(doc));
  return { ...s, font: 'lora', accent: '#0F766E', sample: false, data: { ...fresh(doc, true).data, [img]: { src: PNG, w: 1, h: 1 }, no: 'LAMA-' + doc } };
};
const seedAll = () => DOCS.forEach((D) => ls.setItem(LEGACY_PREFIX + D.id, JSON.stringify(old(D.id))));
const ids = async () => (await listDrafts()).map((d) => d.id).sort();

describe('c. migrasi draf lama', () => {
  it('9 jenis (logo dan font lora): isi identik, penanda ditulis, kunci lama tetap ada', async () => {
    seedAll();
    await migrate();
    expect(await ids()).toEqual(DOCS.map((D) => legacyId(D.id)).sort());
    for (const D of DOCS) {
      const d = (await getDraft(legacyId(D.id)))!;
      expect(d.raw, D.id).toEqual(old(D.id));
      expect(d.state, D.id).toEqual(old(D.id));
      expect(d.doc).toBe(D.id);
      expect(ls.getItem(LEGACY_PREFIX + D.id)).toBe(JSON.stringify(old(D.id)));
    }
    expect(ls.getItem(MIGRATED_KEY)).toBe('1');
  });

  it('dijalankan dua kali (juga seolah tab kedua) tidak menggandakan dan tidak menimpa draf yang sudah diubah', async () => {
    seedAll();
    await migrate();
    const r = db.rows.get(legacyId('invoice'))!;
    await updateDraft(r, { ...old('invoice'), data: { ...old('invoice').data, no: 'INV-BARU' } });
    setBackend(db); // halaman baru
    await migrate();
    await Promise.all([migrate(), migrate()]);
    expect(await countDrafts()).toBe(9);
    expect((await getDraft(legacyId('invoice')))!.state!.data.no).toBe('INV-BARU');
  });
});

describe('d. migrasi terhenti di tengah', () => {
  it('galat setelah 4 draf: penanda belum ditulis; diulang: semua ada, tanpa ganda', async () => {
    seedAll();
    let n = 0;
    db.fail = (op) => { if (op === 'adopt' && ++n > 4) throw new DOMException('penuh', 'QuotaExceededError'); };
    await expect(migrate()).rejects.toThrow();
    expect(db.rows.size).toBe(4);
    expect(ls.getItem(MIGRATED_KEY)).toBeNull();
    db.fail = null;
    await migrate();
    expect(await countDrafts()).toBe(9);
    for (const D of DOCS) expect((await getDraft(legacyId(D.id)))!.state).toEqual(old(D.id));
    expect(ls.getItem(MIGRATED_KEY)).toBe('1');
  });

  it('salinan yang terbaca ulang berbeda: penanda tidak ditulis', async () => {
    seedAll();
    const get = db.get;
    db.get = async (id) => { const r = await get(id); return r && { ...r, state: { rusak: true } }; };
    await migrate();
    expect(ls.getItem(MIGRATED_KEY)).toBeNull();
  });
});

describe('e. hapus draf hasil migrasi', () => {
  it('tidak muncul lagi setelah muat ulang, juga bila tab lama menulis ulang kunci yang sama; Urungkan mengembalikannya', async () => {
    seedAll();
    await migrate();
    const raw = ls.getItem(LEGACY_PREFIX + 'invoice')!;
    const u = (await deleteDraft(legacyId('invoice')))!;
    expect(ls.getItem(LEGACY_PREFIX + 'invoice')).toBeNull();
    setBackend(db);
    await migrate();
    expect(await ids()).not.toContain(legacyId('invoice'));
    // tab lama yang belum tahu penghapusan menyalin dari kunci yang sama: tetap tidak muncul
    ls.setItem(LEGACY_PREFIX + 'invoice', raw);
    setBackend(db);
    await migrate();
    expect(await ids()).not.toContain(legacyId('invoice'));
    ls.removeItem(LEGACY_PREFIX + 'invoice');
    await undoDelete(u);
    expect(await ids()).toContain(legacyId('invoice'));
    expect(ls.getItem(LEGACY_PREFIX + 'invoice')).toBe(raw);
  });
});

describe('f. draf rusak', () => {
  const base = { v: 1, accent: null, font: null, logoSize: 44, paper: 'A4', show: {}, sample: false };
  const RUSAK: [string, string][] = [
    ['JSON tidak sah', '{"v":1,"tpl":'],
    ['data bukan objek', JSON.stringify({ ...base, tpl: 'minimal', data: 'abc' })],
    ['items bukan daftar', JSON.stringify({ ...base, tpl: 'minimal', data: { no: 'X', items: 'abc' } })],
    ['baris item bukan objek', JSON.stringify({ ...base, tpl: 'minimal', data: { no: 'X', items: ['abc'] } })],
    ['logo bukan objek', JSON.stringify({ ...base, tpl: 'minimal', data: { no: 'X', logo: 5 } })],
    ['gambar tidak aman', JSON.stringify({ ...base, tpl: 'minimal', data: { no: 'X', logo: { src: 'javascript:alert(1)' } } })],
  ];
  for (const [name, raw] of RUSAK) {
    it(`${name}: tersalin apa adanya, ditandai rusak, data mentah bisa diunduh, kunci lama tetap`, async () => {
      ls.setItem(LEGACY_PREFIX + 'invoice', raw);
      await migrate();
      const d = (await getDraft(legacyId('invoice')))!;
      expect(d.state).toBeNull();
      expect(JSON.parse(JSON.stringify(rawText(d))) === raw || JSON.stringify(JSON.parse(rawText(d))) === raw).toBe(true);
      expect(ls.getItem(LEGACY_PREFIX + 'invoice')).toBe(raw);
      expect(ls.getItem(MIGRATED_KEY)).toBe('1');
    });
  }

  it('pilihan tampilan tak dikenal (tpl, paper, font, accent, logoSize, show) diganti bawaan di memori; isian utuh', async () => {
    const items = [{ name: 'Jasa desain', desc: '', qty: 1, unit: 'paket', price: 500000 }];
    const raw = { ...base, tpl: 'tidak-ada', paper: 'B9', font: 'comic', accent: 'merah', logoSize: 'besar', show: { zzz: true, qr: 'ya' }, data: { no: 'INV-X', custCo: 'PT Utuh', items } };
    ls.setItem(LEGACY_PREFIX + 'invoice', JSON.stringify(raw));
    await migrate();
    const d = (await getDraft(legacyId('invoice')))!;
    const F = fresh('invoice');
    expect(d.state).not.toBeNull();
    expect(d.notice).toBe(true);
    expect(d.state).toMatchObject({ tpl: F.tpl, paper: F.paper, font: null, accent: null, logoSize: 44, show: F.show });
    expect(d.state!.data).toMatchObject({ no: 'INV-X', custCo: 'PT Utuh', items });
    // data tersimpan tidak berubah sampai pengguna menyimpan
    expect(db.rows.get(legacyId('invoice'))!.state).toEqual(raw);
    // hanya warna atau ukuran logo yang tidak sah: diganti tanpa pemberitahuan
    ls.setItem(LEGACY_PREFIX + 'kuitansi', JSON.stringify({ ...base, tpl: 'classic', paper: 'A5L', accent: 'x', logoSize: -1, data: { no: 'KW' } }));
    setBackend(db);
    await migrate();
    const k = (await getDraft(legacyId('kuitansi')))!;
    expect(k.state).toMatchObject({ accent: null, logoSize: 44 });
    expect(k.notice).toBe(false);
    // aturan impor file tidak berubah: tpl tidak dikenal tetap ditolak saat impor
    const env = JSON.stringify({ format: 'praktisin-draf', version: 1, doc: 'invoice', state: raw });
    expect(() => importDraft('invoice', env)).toThrow(DraftError);
  });

  it('aturan sama dengan impor file: items bukan daftar ditolak juga saat impor', () => {
    const env = (state: unknown) => JSON.stringify({ format: 'praktisin-draf', version: 1, doc: 'invoice', state });
    expect(() => importDraft('invoice', env({ ...portableState(fresh('invoice')), data: { items: 'abc' } }))).toThrow(DraftError);
    expect(checkState('invoice', { ...portableState(fresh('invoice')), data: { items: 'abc' } })).toBeNull();
    for (const D of DOCS) expect(checkState(D.id, old(D.id)), D.id).toEqual(old(D.id));
  });
});

describe('a/b. banyak draf per jenis', () => {
  it('INV-A dan INV-B tersimpan terpisah, terbaru di atas, nama bawaan dari D.file', async () => {
    const A = { ...fresh('invoice'), data: { ...fresh('invoice').data, no: 'INV-A' } };
    const a = await createDraft('invoice', A);
    await new Promise((r) => setTimeout(r, 2));
    const b = await createDraft('invoice', { ...A, data: { ...A.data, no: 'INV-B' } });
    const L = await listDrafts();
    expect(L.map((d) => d.id)).toEqual([b.id, a.id]);
    expect(L.map((d) => d.state!.data.no)).toEqual(['INV-B', 'INV-A']);
    expect(L[1].name).toBe('Invoice INV-A');
  });

  it('perbarui: nama bawaan ikut isi, nama buatan pengguna dipertahankan, waktu diubah selalu naik', async () => {
    const A = { ...fresh('invoice'), data: { ...fresh('invoice').data, no: 'INV-A' } };
    const a = await createDraft('invoice', A);
    const a2 = await updateDraft(a, { ...A, data: { ...A.data, no: 'INV-A2' } });
    expect(a2.name).toBe('Invoice INV-A2');
    expect(a2.updatedAt).toBeGreaterThan(a.updatedAt);
    const named = await renameDraft(a.id, 'Tagihan Bu Sari');
    const a3 = await updateDraft(named, { ...A, data: { ...A.data, no: 'INV-A3' } });
    expect(a3.name).toBe('Tagihan Bu Sari');
    expect(a3.createdAt).toBe(a.createdAt);
  });

  it('penunjuk draf aktif per jenis; bawaan hasil migrasi', () => {
    expect(activeDraft('invoice')).toBe('legacy-invoice');
    setActiveDraft('invoice', 'abc');
    expect(activeDraft('invoice')).toBe('abc');
    expect(activeDraft('kuitansi')).toBe('legacy-kuitansi');
  });
});

describe('g. penyimpanan gagal', () => {
  it('penuh, ditolak, atau tidak tersedia: StorageError berbahasa Indonesia, tidak ada yang tertulis', async () => {
    db.fail = () => { throw new DOMException('x', 'QuotaExceededError'); };
    const e1 = await createDraft('invoice', fresh('invoice')).catch((e) => e);
    expect(e1).toBeInstanceOf(StorageError);
    expect(e1.kind).toBe('full');
    expect(e1.message).toContain('Penyimpanan browser penuh, jadi draf belum tersimpan');
    db.fail = () => { throw new DOMException('x', 'SecurityError'); };
    const e2 = await createDraft('invoice', fresh('invoice')).catch((e) => e);
    expect(e2.message).toContain('tidak mengizinkan penyimpanan draf');
    expect(db.rows.size).toBe(0);
  });
});

describe('j. Hapus Semua Draf', () => {
  it('mengosongkan penyimpanan baru, kunci lama, dan penunjuk aktif; format unduhan tetap', async () => {
    seedAll();
    await migrate();
    await createDraft('invoice', fresh('invoice'));
    setActiveDraft('invoice', 'x');
    ls.setItem('praktisin.format.invoice', 'jpg');
    await wipeDrafts();
    expect(db.rows.size).toBe(0);
    expect([...ls.m.keys()].filter((k) => k.startsWith('praktisin.draf.') || k.startsWith('praktisin.aktif.'))).toEqual([]);
    expect(ls.getItem('praktisin.format.invoice')).toBe('jpg');
    setBackend(db);
    expect(await countDrafts()).toBe(0);
  });
});

describe('i. pemuatan asinkron di store', () => {
  it('draf yang terlambat tidak menimpa isian yang sudah diubah; bila belum diubah, draf dimuat', async () => {
    vi.resetModules();
    const drafts = await import('@/lib/drafts');
    const store = await import('@/lib/store');
    const slow = memory();
    let go!: () => void;
    slow.delay = new Promise<void>((r) => (go = r));
    drafts.setBackend(slow);
    const A = { ...fresh('invoice'), data: { ...fresh('invoice').data, no: 'INV-DRAF' } };
    const B = { ...fresh('kuitansi'), data: { ...fresh('kuitansi').data, no: 'KW-DRAF' } };
    slow.rows.set('legacy-invoice', { id: 'legacy-invoice', doc: 'invoice', name: 'x', createdAt: 1, updatedAt: 1, state: portableState(A) });
    slow.rows.set('legacy-kuitansi', { id: 'legacy-kuitansi', doc: 'kuitansi', name: 'y', createdAt: 1, updatedAt: 1, state: portableState(B) });
    store.getState('invoice');
    store.getState('kuitansi');
    expect(store.isReady('invoice')).toBe(false);
    store.edit('invoice', { data: { ...store.getState('invoice').data, no: 'DIKETIK' } });
    go();
    await store.whenReady('invoice');
    await store.whenReady('kuitansi');
    expect(store.getState('invoice').data.no).toBe('DIKETIK');
    expect(store.getState('invoice').draft).toBeUndefined();
    expect(store.getState('kuitansi').data.no).toBe('KW-DRAF');
    expect(store.getState('kuitansi').draft).toBe('legacy-kuitansi');
    expect(store.getState('kuitansi').saved).toBe(true);
    // draf invoice tidak dibuka karena pengguna sudah mengetik: pemberitahuan sekali
    expect(store.takeNotices()).toEqual([['skipped', 'invoice']]);
    expect(store.takeNotices()).toEqual([]);
  });

  it('draf terakhir rusak: dokumen biasa dipakai dan pemberitahuan disiapkan sekali', async () => {
    vi.resetModules();
    const drafts = await import('@/lib/drafts');
    const store = await import('@/lib/store');
    drafts.setBackend(db);
    ls.setItem(LEGACY_PREFIX + 'invoice', JSON.stringify({ v: 1, tpl: 'minimal', data: { items: 'abc' } }));
    store.getState('invoice');
    await store.whenReady('invoice');
    expect(store.getState('invoice').data.no).toBe(fresh('invoice').data.no);
    expect(store.takeNotices()).toEqual([['broken', 'invoice']]);
    expect(store.takeNotices()).toEqual([]);
  });

  it('IndexedDB tidak tersedia: draf lama tetap ditampilkan dari localStorage, tanpa id draf', async () => {
    vi.resetModules();
    const drafts = await import('@/lib/drafts');
    const store = await import('@/lib/store');
    const down = memory();
    down.fail = () => { throw new DOMException('x', 'InvalidStateError'); };
    drafts.setBackend(down);
    ls.setItem(LEGACY_PREFIX + 'invoice', JSON.stringify(old('invoice')));
    store.getState('invoice');
    await store.whenReady('invoice');
    expect(store.getState('invoice').data.no).toBe('LAMA-invoice');
    expect(store.getState('invoice').draft).toBeUndefined();
  });

  it('template yang dipilih sebelum draf selesai dimuat tetap dipakai, data draf tetap dimuat', async () => {
    vi.resetModules();
    const drafts = await import('@/lib/drafts');
    const store = await import('@/lib/store');
    const actions = await import('@/lib/actions');
    drafts.setBackend(db);
    ls.setItem(LEGACY_PREFIX + 'invoice', JSON.stringify(old('invoice')));
    store.getState('invoice');
    actions.chooseTemplate('invoice', 'elegant');
    await store.whenReady('invoice');
    expect(store.getState('invoice').tpl).toBe('elegant');
    expect(store.getState('invoice').data.no).toBe('LAMA-invoice');
  });

  it('draf dengan tampilan diganti bawaan: terbuka normal dengan pemberitahuan sekali', async () => {
    vi.resetModules();
    const drafts = await import('@/lib/drafts');
    const store = await import('@/lib/store');
    drafts.setBackend(db);
    ls.setItem(LEGACY_PREFIX + 'invoice', JSON.stringify({ ...old('invoice'), tpl: 'tidak-ada' }));
    store.getState('invoice');
    await store.whenReady('invoice');
    expect(store.getState('invoice').data.no).toBe('LAMA-invoice');
    expect(store.getState('invoice').tpl).toBe(fresh('invoice').tpl);
    expect(store.getState('invoice').saved).toBe(true);
    expect(store.takeNotices()).toEqual([['repaired', 'invoice']]);
    expect(store.takeNotices()).toEqual([]);
  });
});
