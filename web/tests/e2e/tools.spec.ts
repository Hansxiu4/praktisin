/* Halaman tools: HTML awal, metadata, anggaran JavaScript, keterpisahan dari dokumen, dan Terbilang Rupiah. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { TOOL_GUIDES } from '../../src/lib/tools/guides';
import { TOOLS, toolHref } from '../../src/lib/tools/registry';
import { at, guard, SITE, TOOL_SLUGS } from './helpers';

const URL_T = '/tools/terbilang-rupiah/';
const html = (p: string) => readFileSync(join('out', p, 'index.html'), 'utf8');
/** Berkas JavaScript awal: skrip dan preload skrip di HTML, tanpa polyfill noModule (dilewati browser modern). */
const scripts = (h: string) => [...new Set([...h.matchAll(/<(?:script|link)\b[^>]*>/g)].map((m) => m[0])
  .filter((t) => !/nomodule/i.test(t) && (t.startsWith('<script') || (/rel="preload"/.test(t) && /as="script"/.test(t))))
  .map((t) => t.match(/(?:src|href)="[^"]*?(\/_next\/[^"?]+)/)?.[1]).filter((u) => !!u) as string[])];
const visible = (h: string) => h.slice(h.indexOf('<main')).replace(/<(script|style|noscript|svg)\b[\s\S]*?<\/\1>/g, ' ').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ');

const angka = (page: Page) => page.locator('#t-angka');
const hasil = (page: Page) => page.locator('#t-hasil');
const buka = async (page: Page) => {
  await page.goto(at(URL_T));
  await page.waitForLoadState('networkidle');
};

/* ---------- berkas hasil build ---------- */

test('TOOL_SLUGS di helpers sama dengan registry', () => expect(TOOL_SLUGS).toEqual(TOOLS.map((t) => t.slug)));

for (const t of TOOLS)
  test(`anggaran: JavaScript awal ${t.slug} maksimal 215 KB gzip`, () => {
    const L = scripts(html(toolHref(t))).map((f) => [f, gzipSync(readFileSync('out' + f)).length] as const);
    const kb = L.reduce((s, [, n]) => s + n, 0) / 1000;
    test.info().annotations.push({ type: 'js', description: `${kb.toFixed(1)} KB gzip` });
    console.log(`JavaScript awal ${t.slug}: ${kb.toFixed(1)} KB gzip, ${L.length} berkas`);
    expect(L.length).toBeGreaterThan(3);
    expect(kb, L.map(([f, n]) => `${f} ${n}`).join('\n')).toBeLessThanOrEqual(215);
  });

test('halaman tools tidak memuat registry, mesin, atau store dokumen', () => {
  // penanda: draf (lib/drafts), data contoh dan formulir (registry), validasi dan unduhan, pdf (engine)
  const TANDA = ['praktisin.draf', 'PT Maju Bersama', 'Ruang untuk meterai', 'Unduhan dibatalkan', 'jspdf'];
  const isi = (p: string) => scripts(html(p)).map((f) => readFileSync('out' + f, 'utf8')).join('\n');
  const ada = (js: string) => TANDA.filter((s) => js.includes(s));
  expect(ada(isi('/buat/invoice/')).length, 'penanda masih berlaku').toBeGreaterThanOrEqual(4);
  for (const p of ['/tools/', ...TOOLS.map(toolHref)]) expect(ada(isi(p)), p).toEqual([]);
  expect(isi(URL_T), 'terbilang() milik kuitansi dipakai').toContain('nominal terlalu besar');
});

test('halaman tool: H1, lead, formulir, dan panduan ada di HTML sebelum JavaScript', () => {
  for (const t of TOOLS) {
    const h = html(toolHref(t)), v = visible(h), g = TOOL_GUIDES[t.id];
    expect([...h.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => m[1])).toEqual([t.name]);
    for (const s of [g.lead, g.heading, g.steps[0], g.faq[2][0]]) expect(v, s).toContain(s);
    expect(h).toMatch(/<noscript>[^<]*(<[^>]+>)*[^<]*JavaScript/);
  }
  const h = html(URL_T);
  for (const s of ['id="t-angka"', 'id="t-rupiah"', 'value="besar"', 'Salin Terbilang', `href="${at('/buat/kuitansi/')}"`]) expect(h, s).toContain(s);
});

test('panduan tools tidak ikut dalam JavaScript klien', () => {
  const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith('.js') ? [join(d, e.name)] : []));
  const js = walk(join('out', '_next')).map((f) => readFileSync(f, 'utf8'));
  for (const g of Object.values(TOOL_GUIDES)) for (const s of [g.steps[0], g.faq[0][1], g.desc]) expect(js.some((j) => j.includes(s.slice(0, 40))), s).toBe(false);
});

test('metadata: judul, canonical, Open Graph, BreadcrumbList, dan WebApplication gratis tanpa rating', async ({ page }) => {
  for (const t of TOOLS) {
    const g = TOOL_GUIDES[t.id], url = SITE + toolHref(t);
    await page.goto(at(toolHref(t)));
    await expect(page).toHaveTitle(`${g.title} di Praktisin`);
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', g.desc);
    await expect(page.locator('meta[name=robots]')).toHaveCount(0);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', url);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', url);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', `${g.title} di Praktisin`);
    const raw = (await page.locator('main script[type="application/ld+json"]').textContent())!;
    const [crumb, app] = JSON.parse(raw);
    expect(crumb['@type']).toBe('BreadcrumbList');
    expect(crumb.itemListElement.map((x: { name: string }) => x.name)).toEqual((await page.locator('.crumb > span').allTextContents()).map((s) => s.trim()));
    expect(crumb.itemListElement.map((x: { item: string }) => x.item)).toEqual([SITE + '/', SITE + '/tools/', url]);
    expect(app).toMatchObject({ '@type': 'WebApplication', name: t.name, url, offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' } });
    expect(raw).not.toMatch(/aggregateRating|ratingValue|"review|FAQPage/i);
  }
});

/* ---------- Terbilang Rupiah ---------- */

test('mengetik: hasil langsung muncul, pilihan huruf dan kata rupiah, tanpa jejak di URL atau penyimpanan', async ({ page }) => {
  const ok = guard(page);
  await buka(page);
  await angka(page).pressSequentially('1500000');
  await expect(hasil(page)).toHaveText('Satu juta lima ratus ribu rupiah');
  await expect(page.locator('.tb-ang')).toHaveText('Rp1.500.000');
  await page.getByRole('radio', { name: 'HURUF BESAR SEMUA' }).check();
  await expect(hasil(page)).toHaveText('SATU JUTA LIMA RATUS RIBU RUPIAH');
  await page.getByRole('radio', { name: 'huruf kecil semua' }).check();
  await expect(hasil(page)).toHaveText('satu juta lima ratus ribu rupiah');
  await page.getByRole('checkbox', { name: /Tambah kata/ }).uncheck();
  await expect(hasil(page)).toHaveText('satu juta lima ratus ribu');
  await angka(page).fill('1.250,5');
  await expect(hasil(page)).toHaveText('seribu dua ratus lima puluh rupiah lima puluh sen');
  await expect(page.locator('.tb-ang')).toContainText('Kata rupiah tetap ditulis karena ada sen.');
  await angka(page).press('Enter');
  await expect(page).toHaveURL(at(URL_T));
  const disk = await page.evaluate(async () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, history.state, (await indexedDB.databases()).map((d) => d.name)]));
  expect(disk).not.toMatch(/1\.?250|1\.?500/);
  expect(disk).not.toContain('praktisin');
  ok();
});

test('galat: pesan dan contoh setelah berhenti mengetik, tanpa hasil lama; kosong bukan galat', async ({ page }) => {
  await buka(page);
  const info = page.locator('#t-info');
  await angka(page).fill('1.500');
  await expect(hasil(page)).toHaveText('Seribu lima ratus rupiah');
  await angka(page).fill('1,500,000');
  await expect(hasil(page)).toHaveText('Hasilnya muncul di sini.');
  await expect(info).toContainText('Contoh: 1.500.000');
  await expect(angka(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(angka(page)).toHaveAccessibleDescription(/Pakai titik untuk ribuan/);
  await expect(page.getByRole('button', { name: 'Salin Terbilang' })).toBeDisabled();
  for (const [v, m] of [['1.5', 'Letak titik'], ['15.00.000', 'Letak titik'], ['-5', 'negatif'], ['abc', 'angka saja'], ['1,505', 'dua angka'], ['1.000.000.000.000.000', 'terlalu besar']]) {
    await angka(page).fill(v);
    await expect(info, v).toContainText(m);
    await expect(info, v).toContainText('Contoh');
    await expect(hasil(page), v).toHaveText('Hasilnya muncul di sini.');
  }
  await angka(page).fill('');
  await expect(info).toHaveText('Titik untuk ribuan, koma untuk sen.');
  await expect(angka(page)).not.toHaveAttribute('aria-invalid');
  await page.waitForTimeout(900);
  await expect(info).toHaveText('Titik untuk ribuan, koma untuk sen.');
});

test('galat tidak berkedip saat angka masih diketik', async ({ page }) => {
  await buka(page);
  await page.evaluate(() => {
    const w = window as unknown as { __bad: number };
    w.__bad = 0;
    new MutationObserver(() => { if (document.querySelector('#t-info.bad')) w.__bad++; }).observe(document.querySelector('#t-info')!, { attributes: true });
  });
  await angka(page).pressSequentially('1.500.000,75', { delay: 60 });
  await expect(hasil(page)).toHaveText('Satu juta lima ratus ribu rupiah tujuh puluh lima sen');
  expect(await page.evaluate(() => (window as unknown as { __bad: number }).__bad)).toBe(0);
});

test('tempel: spasi Excel dan baris baru; dua sel tidak digabung menjadi satu angka', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await buka(page);
  const tempel = async (s: string) => {
    await page.evaluate((x) => navigator.clipboard.writeText(x), s);
    await angka(page).fill('');
    await angka(page).focus();
    await page.keyboard.press('ControlOrMeta+v');
  };
  await tempel('\u00a0Rp\u00a01.500.000,00\u00a0\r\n');
  await expect(hasil(page)).toHaveText('Satu juta lima ratus ribu rupiah');
  await tempel('IDR 1500');
  await expect(hasil(page)).toHaveText('Seribu lima ratus rupiah');
  await tempel('1500\r\n2000\r\n');
  await expect(angka(page)).toHaveValue('1500 2000');
  await expect(hasil(page)).toHaveText('Hasilnya muncul di sini.');
  await expect(page.locator('#t-info')).toContainText('lebih dari satu angka');
  // mengosongkan kolom sesudah tempelan yang disisipkan lewat kode tetap terbaca
  await angka(page).fill('');
  await expect(page.locator('#t-info')).toHaveText('Titik untuk ribuan, koma untuk sen.');
});

test('salin: isi papan klip, pemberitahuan, dan cadangan bila ditolak', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await buka(page);
  const klip = () => page.evaluate(() => navigator.clipboard.readText());
  const T = page.getByRole('button', { name: 'Salin Terbilang' }), A = page.getByRole('button', { name: 'Salin Angka' });
  await expect(T).toBeDisabled();
  await angka(page).fill('Rp 1500000');
  await T.click();
  await expect(page.locator('#toasts')).toContainText('Terbilang disalin.');
  expect(await klip()).toBe('Satu juta lima ratus ribu rupiah');
  await A.click();
  await expect(page.locator('#toasts')).toContainText('Angka disalin.');
  expect(await klip()).toBe('Rp1.500.000');
  // ditolak browser: teks tampil dan sudah terpilih, tanpa pesan berhasil
  await expect(page.locator('#toasts .toast')).toHaveCount(0, { timeout: 8000 });
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new DOMException('ditolak', 'NotAllowedError')); });
  await T.click();
  const m = page.getByLabel(/Browser menolak menyalin otomatis/);
  await expect(m).toHaveValue('Satu juta lima ratus ribu rupiah');
  await expect(m).toBeFocused();
  expect(await m.evaluate((e: HTMLTextAreaElement) => e.value.slice(e.selectionStart, e.selectionEnd))).toBe('Satu juta lima ratus ribu rupiah');
  await page.keyboard.press('ControlOrMeta+c');
  expect(await klip()).toBe('Satu juta lima ratus ribu rupiah');
  await expect(page.locator('#toasts .toast')).toHaveCount(0);
  await A.click();
  await expect(m).toHaveValue('Rp1.500.000');
  await expect(m).toBeFocused();
  await angka(page).fill('5');
  await expect(m).toHaveCount(0);
});

test('keyboard: seluruh alur tanpa tetikus', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await buka(page);
  await angka(page).focus();
  await page.keyboard.type('2.000');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('radio', { name: 'Kapital di awal' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(hasil(page)).toHaveText('DUA RIBU RUPIAH');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('checkbox', { name: /Tambah kata/ })).toBeFocused();
  await page.keyboard.press('Space');
  await expect(hasil(page)).toHaveText('DUA RIBU');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Salin Terbilang' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#toasts')).toContainText('Terbilang disalin.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('DUA RIBU');
});

test('pembaca layar: hasil diumumkan sekali setelah berhenti mengetik, bukan di setiap ketikan', async ({ page }) => {
  await buka(page);
  await page.evaluate(() => {
    const w = window as unknown as { __say: string[] };
    w.__say = [];
    const el = document.querySelector('.tb [role=status]')!;
    new MutationObserver(() => w.__say.push(el.textContent!)).observe(el, { childList: true, characterData: true, subtree: true });
  });
  await angka(page).pressSequentially('1500000', { delay: 50 });
  await expect(page.locator('.tb [role=status]')).toHaveText('Satu juta lima ratus ribu rupiah');
  expect(await page.evaluate(() => (window as unknown as { __say: string[] }).__say)).toEqual(['Satu juta lima ratus ribu rupiah']);
  await expect(hasil(page).locator('xpath=ancestor-or-self::*[@aria-live or @role="status"]')).toHaveCount(0);
});

test('ketikan dan pilihan sebelum JavaScript siap tidak hilang', async ({ page }) => {
  const ok = guard(page);
  let lepas = () => {};
  const tahan = new Promise<void>((r) => { lepas = r; });
  await page.route(/\/_next\/.*\.js/, async (r) => { await tahan; await r.continue(); });
  await page.goto(at(URL_T), { waitUntil: 'commit' });
  await angka(page).fill('1.500');
  await page.getByRole('radio', { name: 'HURUF BESAR SEMUA' }).check();
  await expect(hasil(page)).toHaveText('Hasilnya muncul di sini.');
  lepas();
  await expect(hasil(page)).toHaveText('SERIBU LIMA RATUS RUPIAH');
  await expect(angka(page)).toHaveValue('1.500');
  ok();
});

for (const w of [360, 390, 768, 1440])
  test(`tata letak ${w}px: tombol tidak bergeser oleh hasil atau galat, target sentuh minimal 44 px, tanpa gulir samping`, async ({ browser }) => {
    const c = await browser.newContext({ viewport: { width: w, height: 844 }, hasTouch: w < 1000, isMobile: w < 1000 });
    const page = await c.newPage();
    await buka(page);
    const posisi = () => page.evaluate(() => Math.round(document.querySelector('.tb-act')!.getBoundingClientRect().top + scrollY));
    const awal = await posisi();
    await page.getByRole('radio', { name: 'HURUF BESAR SEMUA' }).check({ force: true });
    for (const v of ['5', '1.500.000', '777.777.777.777', '888.888.888.888.888,88', '999.999.999.999.998,99']) {
      await angka(page).fill(v);
      await expect(hasil(page)).toContainText('RUPIAH');
      expect(await posisi(), v).toBe(awal);
    }
    await page.getByRole('checkbox', { name: /Tambah kata/ }).uncheck({ force: true });
    await expect(page.locator('.tb-ang small')).toBeVisible();
    expect(await posisi(), 'keterangan sen').toBe(awal);
    for (const v of ['1,500,000', '1,500.00', '1.5', '-5', 'abc', '1 500', '1 2', '1,505', '1.500,', ',5', '9999999999999999']) {
      await angka(page).fill(v);
      await expect(page.locator('#t-info.bad'), v).toBeVisible();
      expect(await posisi(), v).toBe(awal);
    }
    const kecil = await page.locator('.tb :is(button,input)').evaluateAll((L) => L.filter((e) => e.checkVisibility()).map((e) => {
      const r = (e.matches('[type=checkbox]') ? e.closest('label')! : e).getBoundingClientRect();
      return [e.id || e.textContent || e.getAttribute('value'), r.width, r.height] as const;
    }).filter(([, a, b]) => a < 44 || b < 44));
    expect(kecil).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
    // keyboard angka tanpa koma: tombol koma menyisipkan di posisi kursor
    await expect(angka(page)).toHaveAttribute('inputmode', 'decimal');
    const koma = page.getByRole('button', { name: 'Sisipkan koma untuk sen' });
    if (w < 1000) {
      await angka(page).fill('1.25050');
      await angka(page).evaluate((e: HTMLInputElement) => e.setSelectionRange(5, 5));
      await koma.tap();
      await expect(angka(page)).toHaveValue('1.250,50');
      await expect(angka(page)).toBeFocused();
      await expect(hasil(page)).toHaveText('SERIBU DUA RATUS LIMA PULUH RUPIAH LIMA PULUH SEN');
    } else await expect(koma).toBeHidden();
    await c.close();
  });

for (const w of [390, 1440])
  test(`axe WCAG 2.2 AA: hasil, galat, dan salin manual (${w}px)`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await buka(page);
    const cek = async (apa: string) => {
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(r.violations.map((v) => `${apa} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    };
    await angka(page).fill('1.250,50');
    await page.getByRole('checkbox', { name: /Tambah kata/ }).uncheck();
    await cek('hasil');
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('ditolak')); });
    await page.getByRole('button', { name: 'Salin Terbilang' }).click();
    await expect(page.locator('#t-manual')).toBeVisible();
    await cek('salin manual');
    await angka(page).fill('1.5');
    await expect(page.locator('#t-info.bad')).toBeVisible();
    await cek('galat');
  });

test.describe('tanpa JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('judul, formulir awal, pesan, dan panduan terlihat; tautan kuitansi bekerja', async ({ page }) => {
    await page.goto(at(URL_T));
    await expect(page.getByRole('heading', { level: 1, name: 'Terbilang Rupiah' })).toBeVisible();
    await expect(angka(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Salin Terbilang' })).toBeDisabled();
    await expect(page.locator('noscript .nojs')).toBeVisible();
    await expect(page.locator('.guide')).toContainText(TOOL_GUIDES.terbilang.steps[0]);
    await angka(page).fill('1500');
    await angka(page).press('Enter');
    await expect(page).toHaveURL(at(URL_T));
    await page.locator('.guide').getByRole('link', { name: 'Kuitansi' }).click();
    await expect(page).toHaveURL(at('/buat/kuitansi/'));
    await page.locator('.guide').getByRole('link', { name: 'Terbilang Rupiah' }).click();
    await expect(page).toHaveURL(at(URL_T));
  });
});
