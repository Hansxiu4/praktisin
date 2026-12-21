/* Invoice 42 item: harus multi-halaman, tanpa teks terpotong atau saling menimpa, dan PDF-nya valid. */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DOCS } from '@/lib/documents/registry';
import { fresh, layout } from '@/lib/documents/state';
import type { TextOp } from '@/lib/engine/doc';
import { renderPdfBuffer } from '@/lib/engine/pdf';

const fontLoader = async (f: string, w: number) => fs.readFileSync(path.resolve(import.meta.dirname, `../../public/fonts/doc/${f}-${w}.ttf`)).toString('base64');

const bigInvoice = (tpl: string) => {
  const s = fresh('invoice');
  s.tpl = tpl;
  s.data.items = Array.from({ length: 42 }, (_, i) => ({ name: `Item layanan nomor ${i + 1}`, desc: i % 4 === 0 ? 'Deskripsi tambahan yang cukup panjang agar baris ini terbungkus menjadi dua baris di kolom barang' : '', qty: (i % 3) + 1, unit: 'jam', price: 125000 + i * 1000 }));
  return s;
};

/** Kotak teks perkiraan (lebar dari metrik font). */
const boxes = (ops: TextOp[], width: (o: TextOp) => number) => ops.map((o) => ({ o, x1: o.x, x2: o.x + width(o), y1: o.y - o.z * 0.75, y2: o.y + o.z * 0.2 }));

describe('invoice 42 item', () => {
  for (const t of DOCS.find((d) => d.id === 'invoice')!.tpls)
    it(`template ${t.id}: multi-halaman, semua item tampil, tidak keluar margin, tidak bertumpuk`, () => {
      const d = layout('invoice', bigInvoice(t.id));
      expect(d.pages.length).toBeGreaterThan(1);
      const texts = d.pages.map((p) => p.filter((o): o is TextOp => o.t === 't'));
      const all = texts.flat().map((o) => o.s);
      for (let i = 1; i <= 42; i++) expect(all.filter((s) => s === `Item layanan nomor ${i}`).length, `item ${i}`).toBe(1);
      expect(all.filter((s) => s.startsWith('Halaman ')).length).toBe(d.pages.length);
      texts.forEach((ops, pi) => {
        for (const o of ops) {
          expect(o.y, `halaman ${pi + 1}: "${o.s}" melewati batas bawah`).toBeLessThanOrEqual(d.H - 20);
          expect(o.y - o.z, `halaman ${pi + 1}: "${o.s}" melewati batas atas`).toBeGreaterThanOrEqual(0);
          const w = d.width(o.s, o.z, o.b, o.f, o.ls);
          expect(o.x + w, `halaman ${pi + 1}: "${o.s}" terpotong di kanan`).toBeLessThanOrEqual(d.W - 8);
          expect(o.x, `halaman ${pi + 1}: "${o.s}" terpotong di kiri`).toBeGreaterThanOrEqual(0);
        }
        const B = boxes(ops, (o) => d.width(o.s, o.z, o.b, o.f, o.ls));
        for (let a = 0; a < B.length; a++)
          for (let b = a + 1; b < B.length; b++) {
            const p = B[a], q = B[b];
            const overlap = p.x1 < q.x2 - 0.5 && q.x1 < p.x2 - 0.5 && p.y1 < q.y2 - 0.5 && q.y1 < p.y2 - 0.5;
            expect(overlap, `halaman ${pi + 1}: "${p.o.s}" menimpa "${q.o.s}"`).toBe(false);
          }
      });
    });

  it('PDF yang dihasilkan valid dan jumlah halamannya sama dengan pratinjau', async () => {
    const d = layout('invoice', bigInvoice('minimal'));
    const buf = Buffer.from(await renderPdfBuffer(d, 'Invoice uji', fontLoader));
    const s = buf.toString('latin1');
    expect(s.startsWith('%PDF-')).toBe(true);
    expect(s.trimEnd().endsWith('%%EOF')).toBe(true);
    expect((s.match(/\/Type \/Page\b(?!s)/g) || []).length).toBe(d.pages.length);
    fs.mkdirSync(path.resolve(import.meta.dirname, '../../test-results'), { recursive: true });
    fs.writeFileSync(path.resolve(import.meta.dirname, '../../test-results/invoice-42.pdf'), buf);
  });
});
