/* Kesetaraan mesin: daftar operasi gambar dari mesin baru harus sama persis dengan prototipe. */
import { describe, expect, it } from 'vitest';
import { DOCS } from '@/lib/documents/registry';
import { fresh, layout, thumb } from '@/lib/documents/state';
import { renderSvg } from '@/lib/engine/svg';
import { FONT_KEYS } from '@/lib/engine/fonts';
import type { DocState } from '@/lib/documents/types';
import { loadPrototype } from './prototype';

const P = loadPrototype();
const json = (o: unknown) => JSON.parse(JSON.stringify(o));
const snap = (d: { W: number; H: number; pages: unknown[] }) => json({ W: d.W, H: d.H, pages: d.pages });

const compare = (id: string, mutate: (s: DocState) => void, empty = false) => {
  const a = P.fresh(id, empty);
  const b = fresh(id, empty);
  mutate(a);
  mutate(b);
  const da = P.layout(id, a);
  const db = layout(id, b);
  expect(snap(db)).toEqual(snap(da));
  for (let i = 0; i < da.pages.length; i++) expect(renderSvg(db, i)).toBe(P.svg(da, i));
};

describe('kesetaraan mesin dengan prototipe', () => {
  it('memiliki 9 dokumen dan 28 template seperti prototipe', () => {
    expect(DOCS.map((d) => d.id)).toEqual(P.DOCS.map((d: { id: string }) => d.id));
    expect(DOCS.reduce((n, d) => n + d.tpls.length, 0)).toBe(28);
    expect(P.DOCS.reduce((n: number, d: { tpls: unknown[] }) => n + d.tpls.length, 0)).toBe(28);
  });

  it('skema formulir dan data contoh identik', () => {
    for (const D of DOCS) {
      const Q = P.doc(D.id);
      expect(json(D.form), D.id).toEqual(json(Q.form));
      expect(json(D.sample), D.id).toEqual(json(Q.sample));
      expect(json(D.tpls), D.id).toEqual(json(Q.tpls));
      expect(json(D.show), D.id).toEqual(json(Q.show));
      expect(json(D.paper), D.id).toEqual(json(Q.paper));
      expect(D.file(D.sample)).toBe(Q.file(Q.sample));
    }
  });

  for (const D of DOCS)
    for (const t of D.tpls)
      describe(`${D.id} / ${t.id}`, () => {
        it('data contoh', () => compare(D.id, (s) => void (s.tpl = t.id)));
        it('setiap ukuran kertas', () => {
          for (const [p] of D.paper) compare(D.id, (s) => { s.tpl = t.id; s.paper = p; });
        });
        it('formulir kosong', () => compare(D.id, (s) => void (s.tpl = t.id), true));
        it('warna, font, ukuran logo, dan bagian tampil diubah', () => {
          for (const f of FONT_KEYS)
            compare(D.id, (s) => {
              s.tpl = t.id;
              s.accent = '#d97706';
              s.font = f;
              s.logoSize = 64;
              for (const k in s.show) s.show[k] = !s.show[k];
            });
        });
        it('gambar mini identik', () => {
          const a = P.thumb(D.id, t.id, '#4F46E5');
          const b = thumb(D.id, t.id, '#4F46E5');
          expect(b.svg).toBe(a.svg);
        });
      });

  it('isi panjang, diskon, pajak, biaya, dan teks di luar font', () => {
    const mut = (s: DocState) => {
      const x = s.data;
      if (Array.isArray(x.items)) {
        x.items = Array.from({ length: 42 }, (_, i) => ({ name: `Barang nomor ${i + 1} — ✓ “khusus” ${'panjang '.repeat(i % 7)}`, desc: i % 3 ? 'Keterangan 😀 tambahan untuk baris ini' : '', qty: (i % 5) + 0.5, unit: 'pcs', price: 12345.67 * (i + 1) }));
        x.discType = 'percent'; x.disc = 12.5; x.taxOn = true; x.tax = 11; x.fee = 20000; x.feeName = 'Ongkos kirim';
      }
      for (const k of ['notes', 'terms', 'open', 'bodyText', 'close', 'summary', 'desc', 'payNote'])
        if (k in x) x[k] = ('Paragraf panjang dengan kata-kata yang cukup banyak untuk dibungkus. '.repeat(30) + '\n\n').repeat(3);
      if ('cc' in x) x.cc = 'Ketua\nBendahara\nArsip';
      if (Array.isArray(x.jobs)) x.jobs = Array.from({ length: 9 }, (_, i) => ({ a: 'Posisi ' + i, b: 'Perusahaan ' + i, per: '2020 – 2021', desc: 'Tugas satu\nTugas dua\nTugas tiga' }));
    };
    for (const D of DOCS) for (const t of D.tpls) for (const [p] of D.paper) compare(D.id, (s) => { s.tpl = t.id; s.paper = p; mut(s); });
  });
});
