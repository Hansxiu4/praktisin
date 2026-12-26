/* Penghubung Worker untuk Gabung PDF: penjaga proses macet, dan proses gabungan di luar Worker. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PDFDocument } from '@cantoo/pdf-lib';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { polos } from '../contoh/pdf';
import { Pekerja } from '@/lib/tools/gambar/klien';
import { kerjakan } from '@/lib/tools/gambar/proses';

type Pesan = { id: number; p: { apa: string } };
class WorkerPalsu {
  static semua: WorkerPalsu[] = [];
  pesan: Pesan[] = [];
  mati = false;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  constructor() { WorkerPalsu.semua.push(this); }
  postMessage(m: Pesan) { this.pesan.push(m); }
  terminate() { this.mati = true; }
  balas(data: unknown) { this.onmessage!({ data }); }
}
const file = (n: string) => new File(['%PDF-'], n);
const catat = (p: Promise<unknown>) => { const h: string[] = []; p.then(() => h.push('ok'), (e: Error) => h.push(e.message)); return h; };

describe('proses macet', () => {
  beforeEach(() => { vi.useFakeTimers(); WorkerPalsu.semua = []; vi.stubGlobal('Worker', WorkerPalsu); vi.stubGlobal('OffscreenCanvas', class {}); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  const W = (i: number) => WorkerPalsu.semua[i];

  it('gabungan tanpa kemajuan 60 detik dihentikan dengan nama filenya; kemajuan mengulang hitungan', async () => {
    const h = catat(new Pekerja().minta({ apa: 'gabung', files: [] }));
    W(0).balas({ id: 1, maju: [0, 2, 'a.pdf'] });
    await vi.advanceTimersByTimeAsync(50_000);
    W(0).balas({ id: 1, maju: [1, 2, 'macet.pdf'] });
    await vi.advanceTimersByTimeAsync(55_000);
    expect(h).toEqual([]);
    expect(W(0).mati).toBe(false);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(W(0).mati).toBe(true);
    expect(h).toEqual([expect.stringMatching(/macet\.pdf.*60 detik/)]);
  });
  it('pemeriksaan yang macet hanya menggagalkan filenya; file sesudahnya diperiksa di Worker baru', async () => {
    const P = new Pekerja(), a = catat(P.minta({ apa: 'periksaGabung', file: file('macet.pdf') })), b = catat(P.minta({ apa: 'periksaGabung', file: file('b.pdf') }));
    await vi.advanceTimersByTimeAsync(65_000);
    expect(a).toEqual([expect.stringMatching(/macet\.pdf.*60 detik/)]);
    expect(b).toEqual([]);
    expect(WorkerPalsu.semua).toHaveLength(2);
    expect(W(1).pesan.map((m) => m.id)).toEqual([2]);
    W(1).balas({ id: 2, hasil: {} });
    await vi.advanceTimersByTimeAsync(0);
    expect(b).toEqual(['ok']);
  });
  it('layar yang tertidur tidak dianggap macet, dan pekerjaan yang selesai tidak meninggalkan penghitung', async () => {
    const h = catat(new Pekerja().minta({ apa: 'gabung', files: [] }));
    await vi.advanceTimersByTimeAsync(5_000);
    vi.setSystemTime(Date.now() + 3_600_000);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(h).toEqual([]);
    W(0).balas({ id: 1, hasil: {} });
    await vi.advanceTimersByTimeAsync(0);
    expect(h).toEqual(['ok']);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('tool gambar tidak ikut dibatasi waktu', async () => {
    const h = catat(new Pekerja().minta({ apa: 'pdf', files: [], opsi: { ukuran: 'a4', arah: 'otomatis', margin: 'kecil' } }));
    await vi.advanceTimersByTimeAsync(300_000);
    expect(h).toEqual([]);
  });
});

describe('proses gabung', () => {
  const pdf = (b: Uint8Array) => new Blob([new Uint8Array(b)]);
  it('halaman terpilih digabung berurutan; file bermasalah disebut dan yang lain tetap ikut', async () => {
    const maju: string[] = [];
    const r = await kerjakan({ apa: 'gabung', files: [
      { nama: 'a.pdf', isi: pdf(polos('a', 3)), halaman: [2, 0] }, { nama: 'rusak.pdf', isi: pdf(polos('x', 6).subarray(0, 900)), halaman: [0] }, { nama: 'b.pdf', isi: pdf(polos('b')), halaman: [0] },
    ] }, (n, t, nama) => maju.push(`${n}/${t} ${nama}`)) as { blob: Blob; halaman: number; gagal: { nama: string; pesan: string }[] };
    expect(r.halaman).toBe(3);
    expect(r.gagal).toEqual([{ nama: 'rusak.pdf', pesan: expect.stringMatching(/rusak|terpotong/) }]);
    expect((await PDFDocument.load(await r.blob.arrayBuffer())).getPageCount()).toBe(3);
    expect(maju).toEqual(expect.arrayContaining(['0/3 a.pdf', '1/3 rusak.pdf', '2/3 b.pdf', '3/3 ']));
  });
  it('semua gagal: tanpa hasil', async () => {
    expect(await kerjakan({ apa: 'gabung', files: [{ nama: 'x.pdf', isi: new Blob(['%PDF-1.7']), halaman: [0] }] }, () => {})).toMatchObject({ blob: null, halaman: 0 });
  });
  it('pemeriksaan: PDF, sandi, gambar di atas 25 MB, dan Word', async () => {
    const periksa = (f: File, sandi?: string) => kerjakan({ apa: 'periksaGabung', file: f, sandi }, () => {});
    const kunci = new File([readFileSync(path.resolve(import.meta.dirname, '../contoh/sandi/aes-256.pdf'))], 'k.pdf');
    expect(await periksa(new File([new Uint8Array(polos('a', 4))], 'a.pdf'))).toMatchObject({ jenis: 'pdf', halaman: 4 });
    expect(await periksa(kunci)).toMatchObject({ minta: 'sandi' });
    expect(await periksa(kunci, 'rahasia')).toMatchObject({ halaman: 2, bersandi: true });
    await expect(periksa(new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), new Uint8Array(26 * 1024 ** 2)], 'besar.jpg'))).rejects.toThrow(/25 MB/);
    await expect(periksa(new File(['{\\rtf1 halo'], 'surat.pdf'))).rejects.toThrow(/Word/);
  });
});
