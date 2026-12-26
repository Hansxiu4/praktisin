import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { at, keepSample, openEditor, PAGES, SLUGS, TOOL_PAGES } from './helpers';

const ALL = [...PAGES, ...TOOL_PAGES, ...SLUGS.map((s) => `/buat/${s}/`)];
const noScrollX = async (page: Page, what: string) => {
  const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(r.sw, `${what}: lebar ${r.sw} > ${r.cw}`).toBeLessThanOrEqual(r.cw);
};

/* Satu uji per halaman, supaya waktu tiap uji tidak bertambah saat halaman atau tool baru ditambahkan. */
for (const p of ALL)
  test(`tanpa gulir horizontal: ${p}`, async ({ page }) => {
    for (const w of [360, 390, 768, 1280, 1440]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(at(p));
      await page.waitForLoadState('networkidle');
      await noScrollX(page, `${p} pada ${w}px`);
      if (p.startsWith('/buat/') && w <= 1020) {
        await page.getByRole('tab', { name: 'Pratinjau' }).click();
        await noScrollX(page, `${p} pada ${w}px (pratinjau)`);
      }
    }
  });

test('seluler: tab Isi Data/Pratinjau, bilah bawah, menu lembar bawah, ketuk untuk zoom', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openEditor(page, 'invoice');
  await expect(page.locator('#p-lihat')).toBeHidden();
  await expect(page.locator('.mbar')).toBeVisible();
  await page.locator('.mbar').getByRole('button', { name: 'Lihat Pratinjau' }).click();
  await expect(page.locator('#p-lihat')).toBeVisible();
  await expect(page.locator('#p-isi')).toBeHidden();
  await expect(page.getByRole('tab', { name: 'Pratinjau' })).toHaveAttribute('aria-selected', 'true');
  const width = () => page.locator('#pgs').evaluate((e) => e.getBoundingClientRect().width);
  const w0 = await width();
  await page.locator('#pgs .sheet').first().click({ position: { x: 60, y: 60 } });
  expect(await width()).toBeGreaterThan(w0 * 1.3);
  await page.locator('#pgs .sheet').first().click({ position: { x: 60, y: 60 } });
  expect(Math.round(await width())).toBe(Math.round(w0));
  await page.getByRole('tab', { name: 'Pratinjau' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Isi Data' })).toBeFocused();
  await expect(page.getByRole('tab', { name: 'Isi Data' })).toHaveAttribute('aria-selected', 'true');

  await page.goto(at('/'));
  await page.getByRole('button', { name: 'Buka menu' }).click();
  const nav = page.locator('#dnav');
  await expect(nav).toBeVisible();
  const box = await nav.boundingBox();
  expect(box!.y + box!.height).toBeGreaterThan(830); // menempel di bawah layar
  await nav.getByRole('link', { name: 'Semua Dokumen' }).first().click();
  await expect(page).toHaveURL(at('/dokumen/'));
  await expect(nav).toBeHidden();
});

const axe = (page: Page) => new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']);
const report = (v: Awaited<ReturnType<AxeBuilder['analyze']>>['violations']) => v.map((x) => `${x.id}: ${x.help}\n  ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join('\n  ')}`).join('\n');

for (const p of ALL)
  for (const w of [1440, 390])
    test(`axe WCAG 2.2 AA tanpa pelanggaran: ${p} (${w}px)`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto(at(p));
      await page.waitForLoadState('networkidle');
      const r = await axe(page).analyze();
      expect(r.violations, `${p}\n${report(r.violations)}`).toEqual([]);
    });

/* Dibagi tiga: satu uji untuk semuanya hampir 30 detik di CI. */
const periksaAxe = (page: Page) => async (what: string) => {
  await page.waitForTimeout(400); // tunggu animasi dialog selesai
  const r = await axe(page).analyze();
  expect(r.violations, `${what}\n${report(r.violations)}`).toEqual([]);
};

test('axe: editor dengan kesalahan, kustomisasi, layar penuh, dan dialog tanya', async ({ page }) => {
  page.on('dialog', (d) => void d.accept());
  const check = periksaAxe(page);
  await openEditor(page, 'invoice');
  await page.getByRole('button', { name: 'Kosongkan' }).click();
  await page.locator('.etop').getByRole('button', { name: 'Unduh PDF' }).click();
  await check('editor dengan kesalahan');
  await page.locator('#sh-look').click();
  await check('kustomisasi');
  await page.getByRole('button', { name: 'Pratinjau layar penuh' }).click();
  await check('layar penuh');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Atur Ulang Formulir' }).click();
  await check('dialog tanya');
});

test('axe: dialog sukses sesudah Isi Data Contoh', async ({ page }) => {
  page.on('dialog', (d) => void d.accept());
  await openEditor(page, 'invoice');
  await page.getByRole('button', { name: 'Atur Ulang Formulir' }).click();
  await page.getByRole('button', { name: 'Isi Data Contoh' }).click();
  const [dl] = await Promise.all([page.waitForEvent('download'), (async () => { await page.locator('.etop').getByRole('button', { name: 'Unduh PDF' }).click(); await keepSample(page); })()]);
  void dl;
  await expect(page.locator('#ddone')).toBeVisible();
  await periksaAxe(page)('dialog sukses');
});

test('axe: pratinjau template, saran pencarian, dan dialog pencarian', async ({ page }) => {
  const check = periksaAxe(page);
  await page.goto(at('/template/'));
  await page.locator('#ggrid .tc').first().getByRole('button', { name: 'Pratinjau' }).last().click();
  await check('pratinjau template');
  await page.keyboard.press('Escape');
  await page.goto(at('/'));
  await page.locator('#q-home').fill('surat');
  await check('saran pencarian');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Cari dokumen' }).first().click();
  await expect(page.locator('#dsearch')).toBeVisible();
  await check('dialog pencarian');
});
