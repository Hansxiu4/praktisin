/* Data contoh: peringatan sebelum unduh/bagikan, Perbaiki Dulu, Buat Dokumen Baru, dan salin ke kuitansi. */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { at, guard, keepSample, openEditor } from './helpers';

test.beforeEach(({ page }) => { page.on('dialog', (d) => void d.accept()); });

/** Nilai fiktif dari data contoh invoice yang tidak boleh terbawa. */
const FAKE = ['Jl. Cendana', '0812-5550-0142', 'studiokarya.example', 'Raka Pradana'];
const ADDR_CONTOH = 'Jl. Merdeka Raya No. 45, Jakarta Pusat 10110';
const ask = (page: Page) => page.locator('#dask');
const unduh = (page: Page, where = '.etop') => page.locator(where).getByRole('button', { name: 'Unduh PDF' });
const menu = (page: Page) => page.locator('.etop').getByRole('button', { name: 'Pilihan format unduhan' });
const pick = async (page: Page, item: RegExp) => {
  await menu(page).click();
  await page.getByRole('menuitem', { name: item }).click();
};
/** Catat unduhan dan panggilan navigator.share. */
const spy = async (page: Page) => {
  await page.addInitScript(() => {
    const w = window as unknown as { shared: number };
    w.shared = 0;
    Object.assign(navigator, { canShare: () => true, share: async () => { w.shared++; } });
  });
  const n = { downloads: 0 };
  page.on('download', () => n.downloads++);
  return { n, shared: () => page.evaluate(() => (window as unknown as { shared: number }).shared) };
};
/** Invoice contoh dengan nama bisnis diganti (sisanya masih contoh). */
const partial = async (page: Page, no?: string) => {
  await openEditor(page, 'invoice');
  if (no) await page.locator('#f-no').fill(no);
  await page.locator('#sh-biz').click();
  await page.locator('#f-biz').fill('Toko Asli Jaya');
  await expect(page.locator('#pgs')).toContainText('Toko Asli Jaya');
};
/** Formulir dari kosong yang diisi lengkap dengan data asli. */
const realInvoice = async (page: Page) => {
  await openEditor(page, 'invoice');
  await page.getByRole('button', { name: 'Kosongkan' }).click();
  await page.locator('#f-no').fill('INV-0500');
  await page.locator('#sh-biz').click();
  await page.locator('#f-biz').fill('Toko Asli Jaya');
  await page.locator('#f-bizAddr').fill('Jl. Asli No. 1, Malang');
  await page.locator('#sh-cust').click();
  await page.locator('#f-custCo').fill('PT Pelanggan Asli');
  await page.locator('#sh-items').click();
  await page.locator('#f-items-0-name').fill('Servis AC');
  await page.locator('#f-items-0-price').fill('90000');
};

test('a. contoh sebagian diganti: PDF, PNG, JPG, dan Bagikan memunculkan dialog; batal tidak membuat berkas', async ({ page }) => {
  const ok = guard(page);
  const s = await spy(page);
  await partial(page);
  await expect(page.locator('#smp')).toContainText(/Masih ada \d+ kolom berisi data contoh\./);
  const triggers: [string, () => Promise<void>, 'Tetap Unduh' | 'Tetap Bagikan'][] = [
    ['PDF', () => unduh(page).click(), 'Tetap Unduh'],
    ['PNG', () => pick(page, /PNG Standar \(150 dpi\)/), 'Tetap Unduh'],
    ['JPG', () => pick(page, /^JPG — ukuran kecil/), 'Tetap Unduh'],
    ['Bagikan PDF', () => pick(page, /^Bagikan PDF/), 'Tetap Bagikan'],
    ['Bagikan JPG', () => pick(page, /^Bagikan JPG/), 'Tetap Bagikan'],
  ];
  for (const [what, go, second] of triggers) {
    await go();
    await expect(ask(page), what).toBeVisible();
    await expect(ask(page).getByRole('heading')).toHaveText('Masih ada data contoh');
    await expect(ask(page)).toContainText('Nomor rekening di dokumen ini bukan rekeningmu.');
    await expect(ask(page)).toContainText(/dan \d+ lainnya/);
    await expect(ask(page).getByRole('button', { name: 'Perbaiki Dulu' })).toBeFocused();
    await expect(ask(page).getByRole('button', { name: second, exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(ask(page)).toHaveCount(0);
  }
  await page.waitForTimeout(500);
  expect(s.n.downloads).toBe(0);
  expect(await s.shared()).toBe(0);
  await expect(page.locator('#ddone')).toHaveCount(0);

  // ditekan berulang: hanya satu dialog, dan Tetap Unduh hanya membuat satu berkas
  await unduh(page).dblclick();
  await expect(ask(page)).toHaveCount(1);
  await Promise.all([page.waitForEvent('download'), keepSample(page)]);
  await expect(page.locator('#ddone')).toContainText('Dokumen ini masih memuat data contoh. Jangan dikirim ke pelanggan.');
  await page.waitForTimeout(500);
  expect(s.n.downloads).toBe(1);
  ok();
});

test('b. Perbaiki Dulu membuka bagian dan memfokuskan kolom contoh pertama (desktop dan HP)', async ({ page }) => {
  const ok = guard(page);
  const s = await spy(page);
  await realInvoice(page);
  await page.locator('#f-custAddr').fill(ADDR_CONTOH);
  await page.locator('#sh-cust').click();
  await expect(page.locator('#sb-cust')).toBeHidden();
  await expect(page.locator('#smp')).toContainText('Masih ada 1 kolom berisi data contoh.');
  await unduh(page).click();
  await expect(ask(page)).toContainText('Kolom berikut masih berisi data contoh: Alamat (Informasi pelanggan).');
  await expect(ask(page)).not.toContainText('rekening');
  await ask(page).getByRole('button', { name: 'Perbaiki Dulu' }).click();
  await expect(ask(page)).toHaveCount(0);
  await expect(page.locator('#sb-cust')).toBeVisible();
  await expect(page.locator('#f-custAddr')).toBeFocused();

  // HP: dari tab Pratinjau kembali ke tab Isi Data
  await page.setViewportSize({ width: 390, height: 800 });
  await page.getByRole('tab', { name: 'Pratinjau' }).click();
  await unduh(page, '.mbar').click();
  await ask(page).getByRole('button', { name: 'Perbaiki Dulu' }).click();
  await expect(page.getByRole('tab', { name: 'Isi Data' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#f-custAddr')).toBeFocused();
  expect(s.n.downloads).toBe(0);
  ok();
});

test('c. formulir dari kosong yang diisi lengkap: tidak ada dialog', async ({ page }) => {
  const ok = guard(page);
  await realInvoice(page);
  await expect(page.locator('#smp .sample')).toHaveCount(0);
  const [dl] = await Promise.all([page.waitForEvent('download'), unduh(page).click()]);
  expect(dl.suggestedFilename()).toBe('Invoice INV-0500.pdf');
  await expect(ask(page)).toHaveCount(0);
  await expect(page.locator('#ddone')).toContainText('Dokumenmu sudah siap digunakan.');
  ok();
});

test('d. contoh diganti lalu Buat Dokumen Baru: identitas asli tetap, nomor naik, tanpa nilai contoh', async ({ page }) => {
  const ok = guard(page);
  await partial(page, 'INV/2026/0007');
  await Promise.all([page.waitForEvent('download'), (async () => { await unduh(page).click(); await keepSample(page); })()]);
  await page.locator('#ddone').getByRole('button', { name: 'Buat Dokumen Baru' }).click();
  await expect(page.locator('#toasts')).toContainText('Dokumen baru siap diisi.');
  await expect(page.locator('#f-biz')).toHaveValue('Toko Asli Jaya');
  await expect(page.locator('#f-no')).toHaveValue('INV/2026/0008');
  await expect(page.locator('#f-bizAddr')).toHaveValue('');
  await expect(page.locator('#pgs')).toContainText('Toko Asli Jaya');
  const text = await page.locator('#pgs').innerText();
  for (const v of [...FAKE, 'Bank Contoh Indonesia', '000 1234 5678', 'PT Maju Bersama', 'Desain Identitas Brand']) expect(text, v).not.toContain(v);
  await expect(page.locator('#smp .sample')).toHaveCount(0);
  ok();
});

test('e. contoh sebagian diganti lalu Buat Kuitansi: pratinjau tanpa data fiktif', async ({ page }) => {
  const ok = guard(page);
  await partial(page);
  await Promise.all([page.waitForEvent('download'), (async () => { await unduh(page).click(); await keepSample(page); })()]);
  await page.locator('#ddone').getByRole('button', { name: 'Buat Kuitansi' }).click();
  await expect(page).toHaveURL(at('/buat/kuitansi/'));
  await expect(page.locator('#toasts')).toContainText('Data yang cocok sudah disalin');
  await expect(page.locator('#pgs')).toContainText('Toko Asli Jaya');
  const text = await page.locator('#pgs').innerText();
  for (const v of FAKE) expect(text, v).not.toContain(v);
  await expect(page.locator('#f-custCo')).toHaveValue('');
  await expect(page.locator('#f-for')).toHaveValue('');
  ok();
});

test('f. unduh dari hero beranda juga memunculkan dialog', async ({ page }) => {
  const ok = guard(page);
  const s = await spy(page);
  await page.goto(at('/'));
  await page.locator('#hd-cu').fill('CV Pelanggan Asli');
  const pdf = page.locator('.win .bar').getByRole('button', { name: 'PDF' });
  await pdf.click();
  await expect(ask(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(ask(page)).toHaveCount(0);
  await page.waitForTimeout(400);
  expect(s.n.downloads).toBe(0);
  await pdf.click();
  await ask(page).getByRole('button', { name: 'Perbaiki Dulu' }).click();
  await expect(page).toHaveURL(at('/buat/invoice/'));
  await expect(page.locator('#f-custCo')).toHaveValue('CV Pelanggan Asli');
  expect(s.n.downloads).toBe(0);
  ok();
});

for (const w of [1440, 390])
  test(`g. axe tanpa pelanggaran: dialog data contoh (${w}px)`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await partial(page);
    await unduh(page, w > 1020 ? '.etop' : '.mbar').click();
    await expect(ask(page)).toBeVisible();
    await page.waitForTimeout(400);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(r.violations, r.violations.map((v) => `${v.id}: ${v.help} ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')}`).join('\n')).toEqual([]);
  });
