/* Registry tools: isi, panduan, breadcrumb, alamat yang diindeks, dan keterpisahan dari kode dokumen. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { GUIDES, guideOf, type Guide } from '@/lib/documents/guides';
import { DOCS, getDoc } from '@/lib/documents/registry';
import { SITE_NAME } from '@/lib/site';
import { TOOL_GUIDES, toolGuideOf } from '@/lib/tools/guides';
import { getToolBySlug, indexedToolPaths, toolGroups, TOOLS, toolCrumbs, toolHref, toolsForDoc, toolsPublic, type ToolDef } from '@/lib/tools/registry';

const src = (f: string) => readFileSync(path.resolve(import.meta.dirname, '../../src', f), 'utf8');
const parts = (g: Guide): string[] => [...g.when, ...g.parts.flat(), ...g.steps, ...g.faq.flat()];
const words = (s: string) => (s.match(/[\p{L}\p{N}][\p{L}\p{N}\-/.]*/gu) || []).length;
const fake = (n: number): ToolDef[] => Array.from({ length: n }, (_, i) => ({ ...TOOLS[0], id: 't' + i, slug: 'tool-' + i }));

describe('registry tools', () => {
  it('hanya tool yang benar-benar ada yang terdaftar', () => {
    expect(TOOLS.map((t) => t.slug)).toEqual(['gabung-pdf', 'kompres-pdf', 'gambar-ke-pdf', 'kompres-gambar', 'pdf-ke-gambar', 'pas-foto', 'heic-ke-jpg', 'png-ke-jpg', 'qr-code', 'jpg-ke-png', 'link-whatsapp', 'terbilang-rupiah', 'sertifikat-massal', 'ubah-ukuran-gambar', 'atur-pdf', 'nomor-watermark-pdf', 'kunci-pdf', 'dng-ke-jpg', 'kompres-video', 'potong-video', 'ambil-audio', 'zip']);
    expect(getToolBySlug('terbilang-rupiah')?.id).toBe('terbilang');
    expect(getToolBySlug('pisah-pdf')).toBeUndefined();
  });

  it('id dan slug unik, tidak bentrok dengan dokumen, dan rel menunjuk yang benar-benar ada', () => {
    expect(new Set(TOOLS.map((t) => t.id)).size).toBe(TOOLS.length);
    expect(new Set(TOOLS.map((t) => t.slug)).size).toBe(TOOLS.length);
    for (const t of TOOLS) {
      expect(DOCS.some((d) => d.id === t.id || d.slug === t.slug), t.id).toBe(false);
      for (const d of t.rel.docs) expect(getDoc(d), `${t.id} -> ${d}`).toBeDefined();
      for (const r of t.rel.tools) expect(TOOLS.some((x) => x.id === r), `${t.id} -> ${r}`).toBe(true);
    }
  });

  it('alamat, breadcrumb, dan tautan dari dokumen terkait', () => {
    const T = getToolBySlug('terbilang-rupiah')!;
    expect(toolHref(T)).toBe('/tools/terbilang-rupiah/');
    expect(toolCrumbs(T)).toEqual([['Beranda', '/'], ['Tools', '/tools/'], ['Terbilang Rupiah']]);
    expect(toolsForDoc('kuitansi').map((t) => t.id)).toEqual(['terbilang']);
    expect(toolsForDoc('nota')).toEqual([]);
  });

  it('/tools/ baru dipublikasikan bila ada minimal 3 tool; halaman tool selalu diindeks', () => {
    expect([0, 1, 2, 3, 4].map((n) => toolsPublic(fake(n)))).toEqual([false, false, false, true, true]);
    expect(indexedToolPaths(fake(2))).toEqual(['/tools/tool-0/', '/tools/tool-1/']);
    expect(indexedToolPaths(fake(3))).toEqual(['/tools/', '/tools/tool-0/', '/tools/tool-1/', '/tools/tool-2/']);
    expect(toolsPublic()).toBe(true);
    expect(indexedToolPaths()).toEqual(['/tools/', '/tools/gabung-pdf/', '/tools/kompres-pdf/', '/tools/gambar-ke-pdf/', '/tools/kompres-gambar/', '/tools/pdf-ke-gambar/', '/tools/pas-foto/', '/tools/heic-ke-jpg/', '/tools/png-ke-jpg/', '/tools/qr-code/', '/tools/jpg-ke-png/', '/tools/link-whatsapp/', '/tools/terbilang-rupiah/', '/tools/sertifikat-massal/', '/tools/ubah-ukuran-gambar/', '/tools/atur-pdf/', '/tools/nomor-watermark-pdf/', '/tools/kunci-pdf/', '/tools/dng-ke-jpg/', '/tools/kompres-video/', '/tools/potong-video/', '/tools/ambil-audio/', '/tools/zip/']);
  });

  it('kelompok di /tools/ memuat setiap tool sekali, tanpa kelompok kosong', () => {
    expect(toolGroups().map(([n, L]) => [n, L.map((t) => t.id)])).toEqual([['Gambar', ['kompres', 'pasfoto', 'heicjpg', 'pngjpg', 'jpgpng', 'ubahukuran', 'dngjpg']], ['PDF', ['gabungpdf', 'kecilpdf', 'gambarpdf', 'pdfgambar', 'aturpdf', 'nomorpdf', 'kuncipdf']], ['Video', ['kompresvideo', 'potongvideo', 'ambilaudio']], ['Dokumen massal', ['sertifikatmassal']], ['File', ['zip']], ['Teks dan QR', ['qr', 'whatsapp', 'terbilang']]]);
    expect(toolGroups(TOOLS.filter((t) => t.group === 'teks')).map(([n]) => n)).toEqual(['Teks dan QR']);
  });

  it('registry tidak menarik komponen, panduan, atau kode dokumen', () => {
    const s = src('lib/tools/registry.ts');
    for (const m of s.matchAll(/^import (type )?.*from '([^']+)'/gm)) expect(m[1], m[2]).toBe('type ');
  });

  it('setiap tool punya komponen di peta terpisah', () => {
    const s = src('components/tools/ToolView.tsx');
    for (const t of TOOLS) expect(s, t.id).toMatch(new RegExp(`\\b${t.id}: dynamic\\(`));
  });
});

describe('panduan tools', () => {
  it('setiap tool punya panduan, tanpa panduan yatim', () => {
    expect(Object.keys(TOOL_GUIDES).sort()).toEqual(TOOLS.map((t) => t.id).sort());
    expect(() => toolGuideOf('tidak-ada')).toThrow(/panduan/i);
  });

  for (const t of TOOLS)
    it(`${t.id}: 200 sampai 350 kata, langkah dan pertanyaan, metadata wajar`, () => {
      const g = toolGuideOf(t.id), n = words(parts(g).join(' '));
      expect(n, `${n} kata`).toBeGreaterThanOrEqual(200);
      expect(n, `${n} kata`).toBeLessThanOrEqual(335);
      expect(g.steps.length).toBeGreaterThanOrEqual(3);
      expect(g.faq).toHaveLength(3);
      for (const [q] of g.faq) expect(q.endsWith('?'), q).toBe(true);
      expect(`${g.title} di ${SITE_NAME}`.length).toBeLessThanOrEqual(60);
      expect(g.desc.length).toBeGreaterThan(80);
      expect(g.desc.length).toBeLessThanOrEqual(160);
      expect(g.lead.length).toBeGreaterThan(20);
      expect(parts(g).join(' ')).not.toMatch(/meterai|materai|undang-undang|\bpasal\b|\bsah\b|\bhukum\b|ppn|pph|\d\s*%|\bpersen\b/i);
    });

  it('terbilang: membahas kuitansi, invoice, dan cek', () => {
    const s = parts(toolGuideOf('terbilang')).join(' ');
    for (const k of [/kuitansi/i, /invoice/i, /\bcek\b/i]) expect(s).toMatch(k);
  });

  it('tautan antartool selalu dua arah', () => {
    for (const t of TOOLS) for (const r of t.rel.tools) expect(TOOLS.find((x) => x.id === r)!.rel.tools, `${r} -> ${t.id}`).toContain(t.id);
  });

  it('WhatsApp dan QR saling ditautkan, dan QR membahas keempat jenis isi', () => {
    const rel = (id: string) => TOOLS.find((t) => t.id === id)!.rel.tools;
    expect(rel('whatsapp')).toContain('qr');
    expect(rel('qr')).toContain('whatsapp');
    expect(toolGuideOf('qr').parts.map(([t]) => t).sort()).toEqual(['Link', 'Teks', 'WhatsApp', 'WiFi']);
  });

  it('tool gambar saling ditautkan, menyebut resolusi tetap, dan tidak menjanjikan JPG tanpa penurunan', () => {
    const G = ['pngjpg', 'jpgpng', 'gambarpdf'];
    for (const id of G) {
      const t = TOOLS.find((x) => x.id === id)!, g = toolGuideOf(id);
      expect(t.rel.tools).toEqual(expect.arrayContaining(G.filter((x) => x !== id)));
      expect(t.rel.docs.length).toBeGreaterThan(0);
      expect(g.lead).toMatch(/resolusi tetap/i);
    }
    const j = JSON.stringify([toolGuideOf('pngjpg'), src('components/tools/KonversiTool.tsx').split('ke === \'jpg\'')]);
    expect(toolGuideOf('pngjpg').lead).toMatch(/kualitas tertinggi/i);
    expect(j).toMatch(/JPG selalu membuang sedikit data/);
    expect(j).not.toMatch(/tanpa penurunan/i);
  });

  it('Gabung PDF ditautkan dua arah dengan Gambar ke PDF, CV, dan surat lamaran, dengan contoh berkas lamaran', () => {
    const t = TOOLS.find((x) => x.id === 'gabungpdf')!, s = parts(toolGuideOf('gabungpdf')).join(' ');
    expect(t.rel).toEqual({ tools: ['gambarpdf', 'aturpdf', 'kecilpdf', 'kuncipdf', 'zip', 'sertifikatmassal'], docs: ['cv', 'lamaran'] });
    expect(TOOLS.find((x) => x.id === 'gambarpdf')!.rel.tools).toContain('gabungpdf');
    for (const d of t.rel.docs) expect(toolsForDoc(d).map((x) => x.id)).toContain('gabungpdf');
    for (const k of [/surat lamaran/i, /\bCV\b/, /ijazah/i, /tanda tangan digital/i]) expect(s).toMatch(k);
  });

  it('tidak ada kalimat yang sama antar panduan tool', () => {
    const L = TOOLS.flatMap((t) => parts(toolGuideOf(t.id)).flatMap((p) => p.split(/(?<=[.?!])\s+/)).filter((s) => words(s) > 3).map((s) => s.trim().toLowerCase()));
    expect(L.filter((s, i) => L.indexOf(s) !== i)).toEqual([]);
  });

  it('tidak ada kalimat yang sama dengan panduan dokumen', () => {
    const split = (g: Guide) => parts(g).flatMap((p) => p.split(/(?<=[.?!])\s+/)).filter((s) => words(s) > 3).map((s) => s.trim().toLowerCase());
    const docs = new Set(Object.keys(GUIDES).flatMap((id) => split(guideOf(id))));
    for (const t of TOOLS) for (const s of split(toolGuideOf(t.id))) expect(docs.has(s), s).toBe(false);
  });
});
