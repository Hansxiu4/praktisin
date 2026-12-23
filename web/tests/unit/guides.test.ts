/* Panduan per dokumen: lengkap untuk setiap dokumen, panjangnya wajar, dan isinya benar-benar berbeda. */
import { describe, expect, it } from 'vitest';
import { GUIDES, guideOf, type Guide } from '@/lib/documents/guides';
import { docCrumbs, DOCS } from '@/lib/documents/registry';
import { SITE_NAME } from '@/lib/site';

const parts = (g: Guide): string[] => [...g.when, ...g.parts.flat(), ...g.steps, ...g.faq.flat()];
const words = (s: string) => (s.match(/[\p{L}\p{N}][\p{L}\p{N}\-/.]*/gu) || []).length;

describe('panduan dokumen', () => {
  it('setiap dokumen punya panduan, tanpa panduan yatim', () => {
    expect(Object.keys(GUIDES).sort()).toEqual(DOCS.map((D) => D.id).sort());
    expect(() => guideOf('tidak-ada')).toThrow(/panduan/i);
  });

  for (const D of DOCS)
    it(`${D.id}: 200 sampai 350 kata, 3 sampai 5 langkah, 3 pertanyaan`, () => {
      const g = guideOf(D.id);
      const n = words(parts(g).join(' '));
      expect(n, `${n} kata`).toBeGreaterThanOrEqual(200);
      expect(n, `${n} kata`).toBeLessThanOrEqual(335); // sisanya untuk judul bagian
      expect(g.steps.length).toBeGreaterThanOrEqual(3);
      expect(g.steps.length).toBeLessThanOrEqual(5);
      expect(g.faq).toHaveLength(3);
      for (const [q] of g.faq) expect(q.endsWith('?'), q).toBe(true);
    });

  it('tidak ada kalimat yang sama persis di dua dokumen', () => {
    const seen = new Map<string, string>();
    for (const D of DOCS)
      for (const s of parts(guideOf(D.id)).flatMap((p) => p.split(/(?<=[.?!])\s+/)).filter((s) => words(s) > 3)) {
        const k = s.trim().toLowerCase();
        expect(seen.get(k), `"${s}" di ${seen.get(k)} dan ${D.id}`).toBeUndefined();
        seen.set(k, D.id);
      }
  });

  it('bukan teks yang sama dengan nama diganti: irisan kata antar panduan rendah', () => {
    const grams = (g: Guide) => {
      const w = parts(g).join(' ').toLowerCase().match(/\p{L}+/gu)!;
      return new Set(w.slice(3).map((_, i) => w.slice(i, i + 4).join(' ')));
    };
    for (const A of DOCS) for (const B of DOCS) {
      if (A.id >= B.id) continue;
      const a = grams(guideOf(A.id)), b = grams(guideOf(B.id));
      const same = [...a].filter((x) => b.has(x)).length;
      expect(same / Math.min(a.size, b.size), `${A.id} dan ${B.id}`).toBeLessThan(0.1);
    }
  });

  it('tanpa klaim hukum, tarif pajak, meterai, atau angka persen', () => {
    for (const D of DOCS) expect(parts(guideOf(D.id)).join(' '), D.id).not.toMatch(/meterai|materai|undang-undang|pasal|sah secara|ppn|pph|\d\s*%|\bpersen\b/i);
  });

  it('title dan description unik dan panjangnya wajar', () => {
    const T = DOCS.map((D) => `${guideOf(D.id).title} di ${SITE_NAME}`), X = DOCS.map((D) => guideOf(D.id).desc);
    expect(new Set(T).size).toBe(DOCS.length);
    expect(new Set(X).size).toBe(DOCS.length);
    T.forEach((t) => expect(t.length, t).toBeLessThanOrEqual(60));
    X.forEach((x) => { expect(x.length, x).toBeGreaterThan(80); expect(x.length, x).toBeLessThanOrEqual(160); });
  });

  it('breadcrumb: Beranda, kategori, nama dokumen', () => {
    expect(docCrumbs(DOCS[0])).toEqual([['Beranda', '/'], ['Dokumen Bisnis', '/dokumen/bisnis/'], ['Invoice']]);
  });
});
