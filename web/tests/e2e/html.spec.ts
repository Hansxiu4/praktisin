/* HTML awal halaman /buat/*: berkas out/ tanpa JavaScript, tampilan tanpa JavaScript, dan peralihan ke editor. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { GUIDES } from '../../src/lib/documents/guides';
import { docHref, DOCS } from '../../src/lib/documents/registry';
import { at, guard } from './helpers';

const html = (slug: string) => readFileSync(join('out', 'buat', slug, 'index.html'), 'utf8');
const text = (h: string) => h.slice(h.indexOf('<body'))
  .replace(/<(script|style|noscript|svg)\b[\s\S]*?<\/\1>/g, ' ').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ');
const words = (s: string) => (s.match(/[\p{L}\p{N}][\p{L}\p{N}\-/.]*/gu) || []).length;

test('berkas HTML: tepat satu H1, minimal 200 kata terlihat, dan tautan dokumen terkait', () => {
  for (const D of DOCS) {
    const h = html(D.slug), n = words(text(h));
    const h1 = [...h.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => m[1].replace(/<!--.*?-->/g, ''));
    expect(h1, D.slug).toEqual([`Buat ${D.short}`]);
    expect(n, `${D.slug}: ${n} kata`).toBeGreaterThanOrEqual(200);
    const g = h.slice(h.indexOf('<section class="guide'));
    expect(words(text('<body>' + g.slice(0, g.indexOf('</section>')))), D.slug).toBeLessThanOrEqual(350);
    for (const r of D.rel) expect(g, `${D.slug} -> ${r}`).toContain(`href="${at(docHref(r))}"`);
    expect(h, D.slug).toMatch(/<noscript>[^<]*(<[^>]+>)*[^<]*JavaScript/);
  }
});

test('berkas HTML: tidak ada paragraf panduan yang sama persis antar dokumen', () => {
  const seen = new Map<string, string>();
  for (const D of DOCS) {
    const h = html(D.slug), g = h.slice(h.indexOf('<section class="guide'));
    for (const m of g.slice(0, g.indexOf('</section>')).matchAll(/<(p|li|dd)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
      const s = text('<body>' + m[2]).trim();
      if (words(s) < 5) continue;
      expect(seen.get(s), `"${s}" di ${seen.get(s)} dan ${D.slug}`).toBeUndefined();
      seen.set(s, D.slug);
    }
  }
  expect(seen.size).toBeGreaterThan(60);
});

test('panduan tidak ikut dimuat dalam JavaScript klien', () => {
  const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith('.js') ? [join(d, e.name)] : []));
  const js = walk(join('out', '_next')).map((f) => readFileSync(f, 'utf8'));
  expect(js.length).toBeGreaterThan(5);
  for (const D of DOCS) for (const s of [GUIDES[D.id].steps[0], GUIDES[D.id].faq[0][0], GUIDES[D.id].desc])
    expect(js.some((j) => j.includes(s.slice(0, 40))), s).toBe(false);
});

test('metadata: title, description, canonical, dan BreadcrumbList sesuai breadcrumb yang terlihat', async ({ page }) => {
  for (const D of DOCS) {
    await page.goto(at(`/buat/${D.slug}/`));
    const title = await page.title();
    expect(title).toBe(`${GUIDES[D.id].title} di Praktisin`);
    expect(title.length).toBeLessThanOrEqual(60);
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', GUIDES[D.id].desc);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', title);
    const canonical = (await page.locator('link[rel=canonical]').getAttribute('href'))!;
    expect(new URL(canonical).pathname).toBe(at(`/buat/${D.slug}/`));
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical);
    await expect(page.locator('#form')).toBeVisible();
    const ld = JSON.parse((await page.locator('main script[type="application/ld+json"]').textContent())!);
    expect(ld['@type']).toBe('BreadcrumbList');
    const seen = await page.locator('.crumb > span').allTextContents();
    expect(ld.itemListElement.map((x: { name: string }) => x.name)).toEqual(seen.map((s) => s.trim()));
    expect(ld.itemListElement.map((x: { position: number }) => x.position)).toEqual([1, 2, 3]);
    const hrefs = await page.locator('.crumb a').evaluateAll((L) => L.map((a) => a.getAttribute('href')));
    expect(ld.itemListElement.map((x: { item: string }) => new URL(x.item).pathname)).toEqual([...hrefs, at(`/buat/${D.slug}/`)].map((h) => (h === '' ? '/' : h!.endsWith('/') ? h : h + '/')));
    expect(ld.itemListElement[2].item).toBe(canonical);
    expect(JSON.stringify(ld)).not.toMatch(/rating|review/i);
  }
  const map = readFileSync(join('out', 'sitemap.xml'), 'utf8');
  for (const D of DOCS) expect(map).toContain(at(`/buat/${D.slug}/</loc>`));
});

test.describe('tanpa JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  for (const w of [1440, 390])
    test(`judul, panduan, dan pesan noscript terlihat tanpa kontrol palsu (${w}px)`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      for (const D of DOCS) {
        await page.goto(at(`/buat/${D.slug}/`));
        await expect(page.locator('h1')).toHaveCount(1);
        await expect(page.getByRole('heading', { level: 1, name: `Buat ${D.short}` })).toBeVisible();
        await expect(page.locator('#v-editor')).toContainText(D.lead);
        await expect(page.locator('.guide h2')).toBeVisible();
        await expect(page.locator('.guide')).toContainText(GUIDES[D.id].steps[0]);
        // getByText melewati isi noscript, jadi periksa elemennya langsung
        await expect(page.locator('noscript .nojs')).toBeVisible();
        expect(await page.locator('noscript .nojs').innerText()).toContain('Editor ini membutuhkan JavaScript');
        await expect(page.locator('main :is(button,input,select,textarea,[role=tab])')).toHaveCount(0);
      }
      // halaman terakhir: Surat Resmi, terkait dengan Surat Penawaran
      await page.locator('.guide').getByRole('link', { name: 'Surat Penawaran' }).click();
      await expect(page).toHaveURL(at('/buat/surat-penawaran/'));
    });
});

/** Jumlah pergeseran tata letak sejak halaman dibuka. */
const watchShift = (page: Page) => page.addInitScript(() => {
  const w = window as unknown as { __cls: number; __src: string[] };
  w.__cls = 0;
  w.__src = [];
  new PerformanceObserver((l) => {
    for (const e of l.getEntries() as unknown as { value: number; hadRecentInput: boolean; sources?: { node?: Element }[] }[]) {
      if (e.hadRecentInput) continue;
      w.__cls += e.value;
      e.sources?.forEach((s) => w.__src.push(`${s.node?.nodeName}.${s.node?.className}`));
    }
  }).observe({ type: 'layout-shift', buffered: true });
});

for (const [w, h] of [[1440, 900], [390, 844]])
  test(`editor siap tanpa pergeseran: CLS di bawah 0,1, judul di posisi yang sama, tepat satu H1 (${w}px)`, async ({ page, browserName }) => {
    const ok = guard(page);
    await page.setViewportSize({ width: w, height: h });
    await watchShift(page);
    /* catat posisi judul dan jumlah H1 pada setiap perubahan DOM, sejak kerangka sampai editor */
    await page.addInitScript(() => {
      const g = window as unknown as { __h1: Set<number>; __top: Set<string> };
      g.__h1 = new Set();
      g.__top = new Set();
      const look = () => {
        const L = document.querySelectorAll('h1');
        /* sebelum CSS diterapkan (margin bawaan body) belum ada yang digambar */
        if (!document.querySelector('.guide') || getComputedStyle(document.body).marginTop !== '0px') return;
        g.__h1.add(L.length);
        if (L[0] && document.fonts.status === 'loaded') { const r = L[0].getBoundingClientRect(); g.__top.add([r.left, r.top + scrollY].map(Math.round).join(',')); }
      };
      new MutationObserver(look).observe(document, { childList: true, subtree: true });
    });
    const out: string[] = [];
    for (const D of DOCS) {
      await page.goto(at(`/buat/${D.slug}/`));
      await expect(page.locator('#form')).toBeVisible();
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(800); // melewati batas tunggu draf 600 ms
      const r = await page.evaluate(() => {
        const g = window as unknown as { __cls: number; __src: string[]; __h1: Set<number>; __top: Set<string> };
        return { cls: g.__cls, src: g.__src, h1: [...g.__h1], top: [...g.__top] };
      });
      out.push(`${D.slug} ${r.cls.toFixed(4)}`);
      expect(r.h1, D.slug).toEqual([1]);
      expect(r.top.length, `${D.slug}: posisi judul ${r.top.join(' | ')}`).toBeLessThanOrEqual(1);
      if (browserName === 'chromium') expect(r.cls, `${D.slug} ${r.src.join(', ')}`).toBeLessThan(0.1);
      await expect(page.locator('h1')).toHaveCount(1);
    }
    test.info().annotations.push({ type: 'cls', description: out.join('; ') });
    console.log(`CLS ${w}px (${browserName}): ${out.join('; ')}`);
    ok();
  });

test('panduan di bawah editor: pratinjau tetap menempel, tidak tertutup bilah bawah, axe bersih', async ({ page }) => {
  const ok = guard(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(at('/buat/invoice/'));
  await expect(page.locator('#form')).toBeVisible();
  const box = async (s: string) => (await page.locator(s).boundingBox())!;
  const split = await box('.split'), guide = await box('.guide');
  expect(guide.y).toBeGreaterThanOrEqual(split.y + split.height - 1);
  expect(guide.width).toBe(1440);
  await page.locator('#sh-cust').click();
  await page.locator('#sh-items').click();
  await page.evaluate(() => scrollTo(0, 500));
  await expect.poll(async () => Math.round((await box('.right')).y)).toBe(68);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.locator('.mbar')).toBeVisible();
  await expect.poll(async () => { const a = await box('.guide .grel >> nth=-1'), b = await box('.mbar'); return a.y + a.height <= b.y; }).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  const r = await new AxeBuilder({ page }).include('.guide').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(r.violations).toEqual([]);
  ok();
});
