/* Dokumen terkait (Bug A) dan kolom pembeda draf (Bug B). */
import { beforeEach, describe, expect, it } from 'vitest';
import { carry, carryState, nextNumber } from '@/lib/actions';
import { DOCS, distinctChanges, distinctFields, getDoc } from '@/lib/documents/registry';
import { sampleFields } from '@/lib/documents/sample';
import { fresh } from '@/lib/documents/state';
import type { DocState } from '@/lib/documents/types';
import type { DocData } from '@/lib/engine/doc';
import { getState, setState } from '@/lib/store';

/** Kolom identitas yang boleh tetap dari draf tujuan (sama dengan KEEP di lib/actions.ts). */
const KEEP = ['logo', 'biz', 'bizPic', 'bizAddr', 'bizPhone', 'bizEmail', 'bank', 'rek', 'an', 'payNote', 'terms', 'signer', 'role', 'signImg', 'receiver', 'place', 'cashier', 'cur', 'taxName'];

const fields = (id: string) => getDoc(id)!.form.flatMap((s) => s.f).filter((f) => f.t !== 'sum');

/** Isi semua kolom teks dengan tanda, daftar dengan satu baris bertanda. */
const filled = (id: string, tag: string): DocData => {
  const d = fresh(id, true).data;
  for (const f of fields(id)) {
    if (f.t === 'list') d[f.k] = [Object.fromEntries((f.sub || []).map((q) => [q.k, q.t === 'qty' ? 2 : q.t === 'money' ? 50000 : `${tag}-${f.k}-${q.k}`]))];
    else if (f.t === 'money' || f.t === 'qty') d[f.k] = 123000;
    else if (f.t === 'image' || f.t === 'select' || f.t === 'date') continue;
    else d[f.k] = `${tag}-${f.k}`;
  }
  if ('no' in d) d.no = `${tag}-0001`;
  return d;
};
const saved = (id: string, data: DocData): DocState => ({ ...fresh(id), data, sample: false, saved: true, dirty: false, touched: true, draft: 'draf-lama', draftAt: 5 });

const PAIRS = DOCS.flatMap((A) => A.rel.map((b) => [A.id, b] as const));

describe('Bug A: dokumen terkait ke tujuan yang sudah tersimpan', () => {
  beforeEach(() => { for (const D of DOCS) setState(D.id, fresh(D.id)); });

  it(`ada ${PAIRS.length} pasangan asal dan tujuan; sebagian besar membawa data`, () => {
    expect(PAIRS.length).toBe(27);
    let carried = 0;
    for (const [a, b] of PAIRS) {
      setState(a, { ...fresh(a), data: filled(a, 'ASAL'), sample: false, touched: true });
      setState(b, saved(b, filled(b, 'LAMA')));
      if (carryState(a, b)) carried++;
    }
    expect(carried).toBeGreaterThanOrEqual(20);
  });

  for (const [a, b] of PAIRS) {
    it(`${a} -> ${b}: dokumen baru tanpa id draf, tanpa sisa data lama atau data contoh; asal tidak berubah`, () => {
      const src: DocState = { ...fresh(a), data: filled(a, 'ASAL'), sample: false, touched: true, saved: true, draft: 'asal' };
      setState(a, src);
      const before = getState(a);
      const snap = JSON.stringify(before);
      setState(b, saved(b, filled(b, 'LAMA')));
      const t = getState(b);
      const n = carryState(a, b);
      if (!n) {
        // tidak ada kolom yang bisa disalin dari asal: tujuan dibuka apa adanya, tanpa diubah
        expect(carry(a, b)).toBe(false);
        expect(getState(b)).toBe(t);
        expect(getState(a)).toBe(before);
        return;
      }
      expect(n.draft).toBeUndefined();
      expect(n.draftAt).toBeUndefined();
      expect(n.saved).toBeFalsy();
      expect(n.sample).toBe(false);
      for (const [k, v] of Object.entries(n.data)) {
        if (KEEP.includes(k)) continue;
        if (k === 'no') { expect(v, `${b}.no`).toBe(nextNumber(`LAMA-0001`)); continue; }
        expect(JSON.stringify(v), `${b}.${k} masih berisi data draf lama`).not.toContain('LAMA');
      }
      expect(sampleFields(getDoc(b)!, n)).toEqual([]);
      // keadaan tujuan di store belum berubah (carryState murni), asal tidak berubah
      expect(getState(b).draft).toBe('draf-lama');
      expect(getState(a)).toBe(before);
      expect(JSON.stringify(getState(a))).toBe(snap);
    });
  }

  it('invoice -> kuitansi tersimpan: pelanggan, nominal, keperluan dari invoice baru; nomor kuitansi naik', () => {
    const items = [{ name: 'Servis AC', desc: '', qty: 2, unit: 'unit', price: 90000 }];
    setState('invoice', { ...fresh('invoice'), sample: false, touched: true, data: { ...fresh('invoice', true).data, no: 'INV-0002', biz: 'Toko Asli', custCo: 'PT Kedua', items, signer: 'Budi' } });
    setState('kuitansi', saved('kuitansi', { ...fresh('kuitansi', true).data, no: 'KWT-0001', custCo: 'PT Pertama', amount: 50000, for: 'Pembayaran invoice INV-0001', biz: 'Toko Asli', receiver: 'Budi' }));
    expect(carry('invoice', 'kuitansi')).toBe(true);
    const k = getState('kuitansi');
    expect([k.data.no, k.data.custCo, k.data.amount, k.data.for, k.data.biz]).toEqual(['KWT-0002', 'PT Kedua', 180000, 'Pembayaran invoice INV-0002', 'Toko Asli']);
    expect(k.draft).toBeUndefined();
    expect([k.dirty, k.touched]).toEqual([true, true]);
  });

  it('asal tanpa pelanggan: pelanggan dan keperluan lama tidak ikut', () => {
    setState('invoice', { ...fresh('invoice'), sample: false, touched: true, data: { ...fresh('invoice', true).data, biz: 'Toko Asli' } });
    setState('kuitansi', saved('kuitansi', { ...fresh('kuitansi', true).data, no: 'KWT-0001', custCo: 'PT Pertama', amount: 50000, for: 'Lama' }));
    const n = carryState('invoice', 'kuitansi')!;
    // invoice asal bernomor bawaan INV-0001: keperluan diambil dari asal, bukan dari kuitansi lama
    expect([n.data.custCo, n.data.amount, n.data.for]).toEqual(['', '', 'Pembayaran invoice INV-0001']);
    expect(n.data.no).toBe('KWT-0002');
  });

  it('asal tanpa data asli: null, tujuan tidak berubah', () => {
    setState('invoice', { ...fresh('invoice'), touched: true });
    const t = saved('kuitansi', { ...fresh('kuitansi', true).data, custCo: 'PT Pertama' });
    setState('kuitansi', t);
    expect(carryState('invoice', 'kuitansi')).toBeNull();
    expect(carry('invoice', 'kuitansi')).toBe(false);
    expect(getState('kuitansi')).toBe(t);
  });
});

describe('Bug B: kolom pembeda draf per jenis', () => {
  it('lamaran: co dan pos; cv: name dan pos; sertifikat: no dan name; lainnya: no', () => {
    expect(distinctFields('lamaran')).toEqual(['co', 'pos']);
    expect(distinctFields('cv')).toEqual(['name', 'pos']);
    expect(distinctFields('sertifikat')).toEqual(['no', 'name']);
    for (const id of ['invoice', 'kuitansi', 'penawaran', 'suratjalan', 'nota', 'resmi']) expect(distinctFields(id), id).toEqual(['no']);
    // setiap kolom pembeda memang ada di formulirnya
    for (const D of DOCS) for (const k of distinctFields(D.id)) expect(fields(D.id).some((f) => f.k === k), `${D.id}.${k}`).toBe(true);
  });

  it('perubahan kolom pembeda terdeteksi dengan label, nilai lama, dan nilai baru', () => {
    expect(distinctChanges('lamaran', { co: 'PT Alfa', pos: 'Staf' }, { co: 'PT Beta', pos: 'Staf' })).toEqual([{ k: 'co', l: 'Nama perusahaan', a: 'PT Alfa', b: 'PT Beta' }]);
    expect(distinctChanges('cv', { name: 'Nadia', pos: 'Staf' }, { name: 'Nadia', pos: 'Manajer' })).toEqual([{ k: 'pos', l: 'Posisi atau profesi', a: 'Staf', b: 'Manajer' }]);
    expect(distinctChanges('sertifikat', { no: '1', name: 'Bagas' }, { no: '1', name: 'Sari' }).map((x) => x.k)).toEqual(['name']);
    expect(distinctChanges('sertifikat', { no: '1', name: 'Bagas' }, { no: '2', name: 'Sari' }).map((x) => x.k)).toEqual(['no', 'name']);
    expect(distinctChanges('invoice', { no: 'A', custCo: 'X' }, { no: 'A', custCo: 'Y' })).toEqual([]);
    expect(distinctChanges('lamaran', { co: 'PT Alfa' }, { co: 'PT Alfa', hr: 'Bu Sari' })).toEqual([]);
  });
});
