/* Pencarian gabungan dokumen dan tools: urutan dokumen tidak boleh berubah dari sebelum tools ada. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { DOCS, docHref } from '@/lib/documents/registry';
import { norm, rank, suggest } from '@/lib/search';
import { ENTRIES } from '@/lib/search-index';
import { TOOLS, type ToolDef } from '@/lib/tools/registry';

vi.mock('next/navigation', () => ({ usePathname: () => '/', useRouter: () => ({ push: () => {} }) }));

const src = (f: string) => readFileSync(path.resolve(import.meta.dirname, '../../src', f), 'utf8');
const KATA = ['invoice', 'tagihan', 'kwitansi', 'kuitansi', 'surat', 'cv', 'loker', 'struk', 'nota', 'penawaran', 'harga', 'bukti pembayaran', 'terbilang', 'bisnis', 'pekerjaan', 'sertifikat', 'surat resmi', 'jalan', 'rupiah', 'a', 'e', 'online', 'zzz', 'angka', 'uang', 'cek'];

/** Salinan aturan pencarian sebelum tools ditambahkan (lib/search.ts di de7da14). */
const lama = (q: string) => {
  const w = norm(q).split(/\s+/).filter(Boolean);
  if (!w.length) return DOCS.map((D) => D.id);
  return DOCS.map((D) => {
    const n = norm(D.name + ' ' + D.short), k = norm(D.keys + ' ' + D.desc + ' ' + D.cat.join(' '));
    let s = 0;
    for (const x of w) {
      if (n.startsWith(x)) s += 6;
      else if (n.includes(x)) s += 4;
      else if (k.includes(x)) s += 1;
      else return [0, D] as const;
    }
    return [s, D] as const;
  }).filter((r) => r[0]).sort((a, b) => b[0] - a[0]).map((r) => r[1].id);
};
const docIds = (L: { kind: string; id: string }[]) => L.filter((e) => e.kind === 'doc').map((e) => e.id);

describe('pencarian gabungan', () => {
  it('urutan dokumen sama seperti sebelumnya, di hasil lengkap maupun saran', () => {
    for (const q of ['', ...KATA]) {
      expect(docIds(rank(q, ENTRIES)), q).toEqual(lama(q));
      expect(docIds(suggest(q, ENTRIES)), `saran ${q}`).toEqual(lama(q).slice(0, q ? 6 : 5));
    }
  });

  it('tool ditemukan lewat nama dan sinonim, dengan alamat dan jenisnya', () => {
    for (const q of ['terbilang', 'terbilang rupiah', 'angka ke huruf'.replace(' ke', ''), 'ejaan']) {
      const e = suggest(q, ENTRIES).find((x) => x.kind === 'tool');
      expect(e, q).toMatchObject({ id: 'terbilang', href: '/tools/terbilang-rupiah/' });
    }
    for (const [q, id] of [['link wa', 'whatsapp'], ['wa.me', 'whatsapp'], ['qr', 'qr'], ['barcode', 'qr'], ['wifi', 'qr']]) expect(suggest(q, ENTRIES)[0], q).toMatchObject({ kind: 'tool', id });
    expect(suggest('terbilang', ENTRIES)[0].kind).toBe('tool');
    expect(suggest('kuitansi', ENTRIES)[0]).toMatchObject({ kind: 'doc', id: 'kuitansi' });
    expect(suggest('', ENTRIES).every((e) => e.kind === 'doc')).toBe(true);
  });

  it('indeks memuat semua dokumen dan tools', () => {
    expect(ENTRIES.map((e) => e.href)).toEqual([...DOCS.map((D) => docHref(D)), ...TOOLS.map((t) => `/tools/${t.slug}/`)]);
  });

  it('navigasi dan pencarian tidak mengimpor registry dokumen', () => {
    for (const f of ['components/Navbar.tsx', 'components/DocumentSearch.tsx', 'lib/search.ts'])
      for (const m of src(f).matchAll(/^import (type )?.*from '([^']*(?:documents|engine|store|drafts|search-index)[^']*)'/gm)) expect(m[1], `${f}: ${m[2]}`).toBe('type ');
  });
});

describe('tautan Tools baru muncul mulai 3 tool', async () => {
  const { Navbar } = await import('@/components/Navbar');
  const { Footer } = await import('@/components/Footer');
  const { ToolsSection } = await import('@/components/tools/ToolsSection');
  const { default: sitemap } = await import('@/app/sitemap');
  const fake = (n: number): ToolDef[] => Array.from({ length: n }, (_, i) => ({ ...TOOLS[0], id: 't' + i, slug: 'tool-' + i, name: 'Tool ' + i, short: 'Tool ' + i }));
  const nav = (tools: boolean) => renderToStaticMarkup(createElement(Navbar, { entries: ENTRIES, tools }));
  /* di luar build, next/link tidak membaca trailingSlash dari next.config */
  const daftar = /href="\/tools\/?"/;

  it('navbar', () => {
    expect(nav(false)).not.toMatch(daftar);
    expect(nav(true)).toMatch(/href="\/template\/?"[^>]*>Template<\/a><\/li><li><a[^>]* href="\/tools\/?"[^>]*>Tools</);
  });
  it('menu HP', async () => {
    const { menuLinks } = await import('@/components/Navbar');
    expect(menuLinks(false).map((l) => l[0])).not.toContain('/tools/');
    expect(menuLinks(true)[3]).toEqual(['/tools/', 'Tools']);
  });
  it('beranda: bagian tools', () => {
    expect(renderToStaticMarkup(createElement(ToolsSection, { tools: fake(2) }))).toBe('');
    const h = renderToStaticMarkup(createElement(ToolsSection, { tools: fake(3) }));
    for (let i = 0; i < 3; i++) expect(h).toContain(`href="/tools/tool-${i}`);
    expect(h).toMatch(daftar);
  });
  it('beranda paling banyak 6 tool', () => {
    const h = renderToStaticMarkup(createElement(ToolsSection, { tools: fake(8) }));
    expect(h.match(/href="\/tools\/tool-/g)).toHaveLength(6);
  });
  it('kaki halaman: paling banyak 4 tool, daftar tools mulai 3', () => {
    const f = (tools?: ToolDef[]) => renderToStaticMarkup(createElement(Footer, tools ? { tools } : {}));
    for (const t of TOOLS.slice(0, 4)) expect(f()).toContain(`href="/tools/${t.slug}`);
    expect(f(fake(9)).match(/href="\/tools\/tool-/g)).toHaveLength(4);
    expect(f(fake(2)).match(/href="\/tools\/tool-/g)).toHaveLength(2);
    expect(f()).toMatch(daftar);
    expect(f(fake(2))).not.toMatch(daftar);
    expect(f(fake(3))).toMatch(daftar);
  });
  it('sitemap saat ini: /tools/ dan semua halaman tool', () => {
    const L = sitemap().map((x) => x.url);
    for (const p of ['/tools/', ...TOOLS.map((t) => `/tools/${t.slug}/`)]) expect(L.filter((u) => u.endsWith(p)), p).toHaveLength(1);
  });
});
