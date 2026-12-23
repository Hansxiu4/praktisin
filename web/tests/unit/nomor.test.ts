/* Nomor otomatis tidak bentrok dengan draf tersimpan berjenis sama (freeNumber, usedNumbers, nextDocument, carryState). */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { carryState, freeNumber, nextDocument } from '@/lib/actions';
import { fresh } from '@/lib/documents/state';
import { setBackend, usedNumbers } from '@/lib/drafts';
import type { DraftBackend, DraftRecord } from '@/lib/drafts/db';
import { setState } from '@/lib/store';

const rec = (doc: string, no: unknown, i = 0): DraftRecord => ({ id: `${doc}-${no}-${i}`, doc, name: 'x', createdAt: 1, updatedAt: 1, state: { data: { no } } });
const backend = (all: DraftBackend['all']): DraftBackend => ({
  all, get: async () => undefined, put: async () => {}, adopt: async () => false, remove: async () => {}, restore: async () => {}, clear: async () => {},
});
const filled = (id: string, data: Record<string, unknown>) => ({ ...fresh(id, true), touched: true, data: { ...fresh(id, true).data, ...data } });

describe('freeNumber', () => {
  const cases: [string, string[], string][] = [
    ['KWT-0002', [], 'KWT-0002'],
    ['KWT-0002', ['kwt-0001', 'kwt-0002'], 'KWT-0003'],
    ['KWT-0002', ['kwt-0002', 'kwt-0003', 'kwt-0005'], 'KWT-0004'],
    ['Kwt-0002 ', ['kwt-0002'], 'Kwt-0003 '],
    ['002/SPH/I/2027', ['002/sph/i/2027'], '003/SPH/I/2027'],
    ['INV-0999', ['inv-0999'], 'INV-1000'],
    ['TAGIHAN', [], 'TAGIHAN'],
    ['TAGIHAN', ['tagihan'], 'TAGIHAN-2'],
    ['TAGIHAN', ['tagihan', 'tagihan-2', 'tagihan-3'], 'TAGIHAN-4'],
    ['', [''], ''],
  ];
  for (const [no, used, out] of cases) it(`${no || '(kosong)'} dengan ${used.length} nomor terpakai -> ${out || '(kosong)'}`, () => expect(freeNumber(no, new Set(used))).toBe(out));

  it('ribuan nomor berurutan tetap selesai dan bebas', () => {
    const used = new Set(Array.from({ length: 5000 }, (_, i) => 'inv-' + String(i + 1).padStart(4, '0')));
    expect(freeNumber('INV-0001', used)).toBe('INV-5001');
  });
});

describe('usedNumbers', () => {
  it('hanya jenis yang sama, tanpa spasi tepi dan huruf besar-kecil, termasuk draf rusak', async () => {
    setBackend(backend(async () => [rec('kuitansi', ' KWT-0001 '), rec('kuitansi', 'kwt-0002'), rec('invoice', 'INV-0009'), rec('kuitansi', ''), rec('kuitansi', 7), { ...rec('kuitansi', 'x', 1), state: 'bukan json' }, { ...rec('kuitansi', 'x', 2), state: null }]));
    expect([...(await usedNumbers('kuitansi'))].sort()).toEqual(['7', 'kwt-0001', 'kwt-0002']);
  });

  it('draf tidak bisa dibaca: himpunan kosong, tanpa galat', async () => {
    setBackend(backend(async () => { throw new DOMException('diblokir', 'SecurityError'); }));
    expect((await usedNumbers('kuitansi')).size).toBe(0);
  });

  it('penyimpanan yang tidak pernah menjawab tidak menahan pengguna', async () => {
    vi.useFakeTimers();
    try {
      setBackend(backend(() => new Promise(() => {})));
      const p = usedNumbers('kuitansi');
      await vi.advanceTimersByTimeAsync(2000);
      expect((await p).size).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('dokumen baru melewati nomor yang terpakai', () => {
  beforeEach(() => {
    setState('kuitansi', fresh('kuitansi'));
    setState('invoice', filled('invoice', { no: 'INV-0005', custCo: 'PT Asli', biz: 'Toko Asli' }));
  });

  it('Buat Dokumen Baru: KWT-0001 dengan KWT-0002 terpakai -> KWT-0003; tanpa himpunan tetap KWT-0002', () => {
    setState('kuitansi', filled('kuitansi', { no: 'KWT-0001', biz: 'Toko Asli' }));
    expect(nextDocument('kuitansi').data.no).toBe('KWT-0002');
    expect(nextDocument('kuitansi', new Set(['kwt-0001', 'kwt-0002'])).data.no).toBe('KWT-0003');
  });

  it('dokumen terkait: tujuan sudah berisi maupun belum pernah diisi', () => {
    const used = new Set(['kwt-0001', 'kwt-0002']);
    expect(carryState('invoice', 'kuitansi', used)!.data.no).toBe('KWT-0003');
    setState('kuitansi', filled('kuitansi', { no: 'KWT-0001', biz: 'Toko Asli' }));
    const n = carryState('invoice', 'kuitansi', used)!;
    expect(n.data.no).toBe('KWT-0003');
    expect(n.data.for).toBe('Pembayaran invoice INV-0005');
  });

  it('dokumen tanpa kolom nomor tidak mendapat nomor', () => {
    setState('cv', filled('cv', { name: 'Ani' }));
    expect('no' in nextDocument('cv', new Set(['x'])).data).toBe(false);
  });
});
