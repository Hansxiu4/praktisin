/* Data contoh: deteksi per kolom, nomor berikutnya, Buat Dokumen Baru, dan salin ke dokumen terkait. */
import { beforeEach, describe, expect, it } from 'vitest';
import { carry, nextDocument, nextNumber } from '@/lib/actions';
import { DOCS, getDoc } from '@/lib/documents/registry';
import { FIKTIF, NETRAL, sampleFields, sampleMessage } from '@/lib/documents/sample';
import { clone, fresh } from '@/lib/documents/state';
import type { DocDef, DocState } from '@/lib/documents/types';
import type { DocData } from '@/lib/engine/doc';
import { getState, setState } from '@/lib/store';

const FAKE = ['Jl. Cendana', '0812-5550-0142', 'studiokarya.example', 'Raka Pradana', 'Bank Contoh Indonesia', '000 1234 5678'];
const formKeys = (D: DocDef) => D.form.flatMap((s) => s.f).filter((f) => f.t !== 'sum').map((f) => f.k);
const filled = (v: unknown) => v != null && v !== '' && !(Array.isArray(v) && !v.length);
/** Kolom formulir yang seharusnya terdeteksi pada data contoh utuh. */
const expected = (D: DocDef) => formKeys(D).filter((k) => !NETRAL.includes(k) && filled(D.sample[k]));
const keys = (D: DocDef, s: Pick<DocState, 'data' | 'sample'>) => sampleFields(D, s).map((x) => x.k);
const state = (id: string, data: DocData, sample: boolean): DocState => ({ ...fresh(id), data, sample });

describe('deteksi data contoh per kolom', () => {
  it('ada 9 dokumen yang diuji', () => expect(DOCS.length).toBe(9));

  for (const D of DOCS) {
    describe(D.id, () => {
      it('contoh utuh: semua kolom bukan NETRAL yang berisi dihitung, urut sesuai formulir', () => {
        const k = keys(D, fresh(D.id));
        expect(k.length).toBeGreaterThan(0);
        expect(k).toEqual(expected(D));
        expect(k.filter((x) => NETRAL.includes(x))).toEqual([]);
        const labels = sampleFields(D, fresh(D.id)).map((x) => x.l);
        expect(labels.every((l) => typeof l === 'string' && l.length > 0)).toBe(true);
      });

      it('contoh sebagian diganti: kolom yang diganti tidak dihitung lagi', () => {
        const all = expected(D);
        const k = all.find((x) => typeof D.sample[x] === 'string')!;
        const s = fresh(D.id);
        const n = keys(D, { ...s, data: { ...s.data, [k]: 'Nilai Asli Pengguna' } });
        expect(n).not.toContain(k);
        expect(n.length).toBe(all.length - 1);
      });

      it('dikosongkan: tidak ada kolom contoh', () => {
        expect(keys(D, fresh(D.id, true))).toEqual([]);
        const s = fresh(D.id);
        const blank = Object.fromEntries(Object.keys(s.data).map((k) => [k, NETRAL.includes(k) ? s.data[k] : Array.isArray(s.data[k]) ? [] : '']));
        expect(keys(D, { ...s, data: blank })).toEqual([]);
      });

      it('draf tercemar (sample false): kolom fiktif dari contoh dokumen mana pun tetap terdeteksi', () => {
        const fk = formKeys(D).filter((k) => FIKTIF.includes(k));
        expect(fk.length).toBeGreaterThan(0);
        const data = fresh(D.id, true).data;
        for (const k of fk) {
          const src = DOCS.find((o) => o.id !== D.id && filled(o.sample[k])) || DOCS.find((o) => filled(o.sample[k]))!;
          data[k] = clone(src.sample[k]);
        }
        expect(keys(D, state(D.id, data, false))).toEqual(fk);
        /* kolom biasa yang sama dengan contoh tidak dihitung saat sample false (mis. nomor) */
        expect(keys(D, state(D.id, { ...data, no: D.sample.no }, false))).not.toContain('no');
      });
    });
  }

  it('logo: bertanda sample tanpa src dihitung contoh; logo unggahan tidak', () => {
    const D = getDoc('invoice')!;
    const s = fresh('invoice', true);
    expect(keys(D, state('invoice', { ...s.data, logo: { sample: 3 } }, false))).toEqual(['logo']);
    expect(keys(D, state('invoice', { ...s.data, logo: { sample: 1, src: 'data:image/png;base64,AA' } }, false))).toEqual([]);
    expect(keys(D, state('invoice', { ...fresh('invoice').data, logo: { src: 'data:image/png;base64,AA' } }, true))).not.toContain('logo');
  });

  it('daftar dibandingkan per baris: satu baris contoh cukup, jumlah yang diubah tetap contoh', () => {
    const D = getDoc('invoice')!;
    const s = fresh('invoice');
    const real = { name: 'Servis AC', desc: '', qty: 2, unit: 'unit', price: 90000 };
    const one = sampleFields(D, { ...s, data: { ...s.data, items: [real, { ...s.data.items[1], qty: 9 }] } }).find((x) => x.k === 'items');
    expect(one?.path).toBe('items.1.name');
    expect(keys(D, { ...s, data: { ...s.data, items: [real] } })).not.toContain('items');
  });

  it('label kembar di beberapa bagian diberi nama bagiannya, label unik tetap', () => {
    const D = getDoc('invoice')!;
    const L = sampleFields(D, fresh('invoice'));
    const by = (k: string) => L.find((x) => x.k === k)?.l;
    expect(by('bizAddr')).toBe('Alamat (Informasi bisnis)');
    expect(by('custAddr')).toBe('Alamat (Informasi pelanggan)');
    expect(by('bizPhone')).toBe('Nomor WhatsApp (Informasi bisnis)');
    expect(by('custPhone')).toBe('Nomor WhatsApp (Informasi pelanggan)');
    expect(by('no')).toBe(D.form.flatMap((s) => s.f).find((f) => f.k === 'no')!.l);
    expect(sampleMessage(L.filter((x) => x.k === 'custAddr'))).toBe('Kolom berikut masih berisi data contoh: Alamat (Informasi pelanggan).');
    // label yang sama di satu bagian saja (Jabatan di sertifikat) tidak diberi nama bagian
    const S = getDoc('sertifikat')!;
    expect(sampleFields(S, fresh('sertifikat')).filter((x) => x.l.startsWith('Jabatan')).every((x) => x.l === 'Jabatan')).toBe(true);
    // semua dokumen: label di dialog tidak pernah kembar antarbagian
    for (const X of DOCS) {
      const F = sampleFields(X, fresh(X.id));
      for (const a of F) for (const b of F) if (a.sec !== b.sec) expect(a.l, X.id).not.toBe(b.l);
    }
  });

  it('pesan: maksimal 5 label, "dan N lainnya", dan peringatan rekening', () => {
    const D = getDoc('invoice')!;
    const L = sampleFields(D, fresh('invoice'));
    const m = sampleMessage(L);
    expect(m).toContain(`dan ${L.length - 5} lainnya`);
    expect(m.split(':')[1].split(',').length).toBe(6);
    expect(m).toContain('Nomor rekening di dokumen ini bukan rekeningmu.');
    const noBank = sampleMessage(L.filter((x) => !['bank', 'rek', 'an'].includes(x.k)).slice(0, 2));
    expect(noBank).not.toContain('rekening');
    expect(noBank).not.toContain('lainnya');
  });
});

describe('nextNumber', () => {
  const cases: [string, string][] = [
    ['INV/2026/0007', 'INV/2026/0008'],
    ['007/SPH/I/2027', '008/SPH/I/2027'],
    ['INV-0012', 'INV-0013'],
    ['2026/INV/0007', '2026/INV/0008'],
    ['INV-0007-2026', 'INV-0008-2026'],
    ['INV/0007/12/2026', 'INV/0008/12/2026'],
    ['INV-20261222-001', 'INV-20261222-002'],
    ['INV/2026/XII/0007', 'INV/2026/XII/0008'],
    ['INV-0999', 'INV-1000'],
    ['INV-9999', 'INV-10000'],
    ['TANPA', 'TANPA'],
    ['INV-2026', 'INV-2027'],
    ['', ''],
  ];
  for (const [a, b] of cases) it(`${a || '(kosong)'} -> ${b || '(kosong)'}`, () => expect(nextNumber(a)).toBe(b));
});

/** Invoice berisi contoh dengan beberapa kolom diganti pengguna. */
const partial = (p: DocData): DocState => {
  const s = fresh('invoice');
  return { ...s, data: { ...s.data, ...p }, touched: true, dirty: true };
};

describe('Buat Dokumen Baru (nextDocument)', () => {
  beforeEach(() => setState('invoice', fresh('invoice')));

  it('contoh sebagian diganti: identitas asli tetap, kolom contoh dikosongkan, nomor contoh diganti nomor awal', () => {
    setState('invoice', partial({ biz: 'Toko Asli Jaya', bank: 'Bank Asli', signer: 'Budi Santoso' }));
    const n = nextDocument('invoice');
    expect(n.sample).toBe(false);
    expect(n.data.biz).toBe('Toko Asli Jaya');
    expect(n.data.bank).toBe('Bank Asli');
    expect(n.data.signer).toBe('Budi Santoso');
    expect(n.data.no).toBe('INV-0001');
    for (const k of ['bizAddr', 'bizPhone', 'bizEmail', 'bizPic', 'rek', 'an']) expect(n.data[k], k).toBe('');
    expect(n.data.logo).toBeNull();
    const j = JSON.stringify(n.data);
    for (const v of FAKE) expect(j).not.toContain(v);
  });

  it('nomor asli dinaikkan pada kelompok angka urut, bukan tahun', () => {
    setState('invoice', partial({ biz: 'Toko Asli', no: 'INV/2026/0007' }));
    expect(nextDocument('invoice').data.no).toBe('INV/2026/0008');
  });

  it('dokumen bukan contoh: semua kolom KEEP dibawa', () => {
    const d = { ...fresh('invoice', true).data, biz: 'CV Asli', bizAddr: 'Jl. Asli 1', rek: '123', an: 'CV Asli', no: 'A-09' };
    setState('invoice', { ...fresh('invoice'), data: d, sample: false });
    const n = nextDocument('invoice');
    expect([n.data.biz, n.data.bizAddr, n.data.rek, n.data.an, n.data.no]).toEqual(['CV Asli', 'Jl. Asli 1', '123', 'CV Asli', 'A-10']);
  });

  it('draf tercemar: kolom fiktif dari contoh tidak dibawa', () => {
    const d = { ...fresh('invoice', true).data, biz: 'CV Asli', bizAddr: 'Jl. Cendana No. 18, Bandung 40115', no: 'A-1' };
    setState('invoice', { ...fresh('invoice'), data: d, sample: false });
    const n = nextDocument('invoice');
    expect([n.data.biz, n.data.bizAddr]).toEqual(['CV Asli', '']);
  });
});

describe('salin ke dokumen terkait (carry)', () => {
  beforeEach(() => {
    for (const id of ['invoice', 'kuitansi', 'suratjalan']) setState(id, fresh(id));
  });

  it('kuitansi dari invoice contoh sebagian diganti: hanya nilai asli, tanpa data fiktif', () => {
    setState('invoice', partial({ biz: 'Toko Asli Jaya' }));
    expect(carry('invoice', 'kuitansi')).toBe(true);
    const k = getState('kuitansi');
    expect(k.sample).toBe(false);
    expect(k.data.biz).toBe('Toko Asli Jaya');
    expect([k.data.amount, k.data.for, k.data.receiver, k.data.custCo, k.data.bizAddr, k.data.bizPhone]).toEqual(['', '', '', '', '', '']);
    const j = JSON.stringify(k.data);
    for (const v of FAKE) expect(j).not.toContain(v);
    expect(sampleFields(getDoc('kuitansi')!, k)).toEqual([]);
  });

  it('kuitansi dari invoice asli: nominal, keperluan, penerima, dan pembayar diisi', () => {
    const items = [{ name: 'Servis AC', desc: '', qty: 2, unit: 'unit', price: 90000 }];
    setState('invoice', partial({ biz: 'Toko Asli', no: 'INV-0100', items, signer: 'Budi', custCo: 'PT Pelanggan Asli' }));
    expect(carry('invoice', 'kuitansi')).toBe(true);
    const k = getState('kuitansi').data;
    expect([k.amount, k.for, k.receiver, k.custCo]).toEqual([180000, 'Pembayaran invoice INV-0100', 'Budi', 'PT Pelanggan Asli']);
  });

  it('tidak ada data asli: false dan tujuan tidak berubah', () => {
    setState('invoice', partial({}));
    const before = getState('kuitansi');
    expect(carry('invoice', 'kuitansi')).toBe(false);
    expect(getState('kuitansi')).toBe(before);
  });

  it('baris contoh tidak ikut; tanpa baris asli dipakai satu baris kosong', () => {
    const s = fresh('invoice');
    const real = { name: 'Servis AC', desc: '', qty: 2, unit: 'unit', price: 90000 };
    setState('invoice', partial({ cust: 'Pelanggan Asli', items: [s.data.items[0], real] }));
    expect(carry('invoice', 'suratjalan')).toBe(true);
    expect(getState('suratjalan').data.items.map((r: DocData) => r.name)).toEqual(['Servis AC']);

    setState('suratjalan', fresh('suratjalan'));
    setState('invoice', partial({ cust: 'Pelanggan Asli' }));
    expect(carry('invoice', 'suratjalan')).toBe(true);
    const it0 = getState('suratjalan').data.items;
    expect(it0.length).toBe(1);
    expect(it0[0].name).toBe('');
  });

  it('tujuan yang sudah pernah diisi tidak ditimpa: dokumen baru dari nextDocument, id draf dilepas', () => {
    setState('invoice', partial({ biz: 'Toko Asli' }));
    setState('kuitansi', { ...fresh('kuitansi', true), data: { ...fresh('kuitansi', true).data, no: 'KWT-0005', custCo: 'PT Lama', amount: 7000, for: 'Lama' }, sample: false, touched: true, saved: true, draft: 'k1', draftAt: 3 });
    const before = getState('kuitansi');
    expect(carry('invoice', 'kuitansi')).toBe(true);
    const k = getState('kuitansi');
    expect(k).not.toBe(before);
    expect([k.draft, k.data.no, k.data.custCo, k.data.amount, k.data.for, k.data.biz]).toEqual([undefined, 'KWT-0006', '', '', '', 'Toko Asli']);
  });
});
