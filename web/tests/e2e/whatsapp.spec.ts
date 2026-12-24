/* Link WhatsApp: alur utama, galat, contoh pesan, salin, keyboard, tata letak, dan tanpa JavaScript. */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { TOOL_GUIDES } from '../../src/lib/tools/guides';
import { at, guard } from './helpers';

const URL_W = '/tools/link-whatsapp/';
const N = '6281234567890';
const nomor = (page: Page) => page.getByLabel('Nomor WhatsApp');
const pesan = (page: Page) => page.getByLabel('Pesan pembuka (opsional)');
const link = (page: Page) => page.locator('#w-link');
const info = (page: Page) => page.locator('#w-nomor-info');
const buka = async (page: Page) => {
  await page.goto(at(URL_W));
  await page.waitForLoadState('networkidle');
};

test('nomor dan pesan menjadi link: salin, buka, pratinjau, tanpa jejak di URL atau penyimpanan', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const ok = guard(page);
  await buka(page);
  await expect(page.getByRole('button', { name: 'Salin Link' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Buka WhatsApp' })).toBeDisabled();
  await nomor(page).pressSequentially('0812-3456-7890');
  await expect(link(page)).toHaveText(`https://wa.me/${N}`);
  await expect(info(page)).toHaveText('Nomor tujuan: +62 812-3456-7890');
  const isi = 'Halo 👋\nsaya mau *pesan* <b>2</b> & tanya?';
  await pesan(page).fill(isi);
  const mau = `https://wa.me/${N}?text=${encodeURIComponent(isi)}`;
  await expect(link(page)).toHaveText(mau);
  const a = page.getByRole('link', { name: 'Buka WhatsApp' });
  await expect(a).toHaveAttribute('href', mau);
  await expect(a).toHaveAttribute('target', '_blank');
  await expect(a).toHaveAttribute('rel', 'noopener noreferrer');
  expect(await page.locator('#w-lihat').innerText()).toBe('Halo 👋\nsaya mau pesan <b>2</b> & tanya?');
  await expect(page.locator('#w-lihat strong')).toHaveText('pesan');
  await expect(page.locator('#w-lihat b')).toHaveCount(0);
  await page.getByRole('button', { name: 'Salin Link' }).click();
  await expect(page.locator('#toasts')).toContainText('Link disalin.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(mau);
  await nomor(page).press('Enter');
  await expect(page).toHaveURL(at(URL_W));
  const jejak = await page.evaluate(async () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, history.state, (await indexedDB.databases()).map((d) => d.name)]));
  expect(jejak).not.toMatch(/81234567890|Halo|praktisin\./);
  ok();
});

test('nomor berawalan 8 ditanya, bukan ditebak', async ({ page }) => {
  await buka(page);
  await nomor(page).fill('81234567890');
  await expect(info(page)).toContainText('Maksudmu +62 812-3456-7890?');
  await expect(link(page)).toContainText('Isi nomor di atas');
  await info(page).getByRole('button', { name: 'Ya' }).click();
  await expect(nomor(page)).toHaveValue('+62 812-3456-7890');
  await expect(nomor(page)).toBeFocused();
  await expect(link(page)).toHaveText(`https://wa.me/${N}`);
});

test('galat nomor dengan contoh, dan dua nomor tempelan tidak digabung', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await buka(page);
  for (const [v, m] of [['0812abc', 'angka saja'], ['0812', 'terlalu pendek'], ['081234567890 / 081298765432', 'satu nomor'], ['0812345678901234', 'terlalu panjang'], ['6591234567', 'kode negara']]) {
    await nomor(page).fill(v);
    await expect(info(page), v).toContainText(m);
    await expect(info(page), v).toContainText('Contoh: ');
    await expect(nomor(page)).toHaveAttribute('aria-invalid', 'true');
    await expect(nomor(page)).toHaveAccessibleDescription(/Contoh: /);
    await expect(page.getByRole('button', { name: 'Salin Link' })).toBeDisabled();
  }
  await page.evaluate(() => navigator.clipboard.writeText('0812345678\r\n0812987654\r\n'));
  await nomor(page).fill('');
  await nomor(page).focus();
  await page.keyboard.press('ControlOrMeta+v');
  await expect(nomor(page)).toHaveValue('0812345678, 0812987654');
  await expect(info(page)).toContainText('satu nomor');
  await nomor(page).fill('');
  await expect(nomor(page)).not.toHaveAttribute('aria-invalid');
  await expect(info(page)).toHaveText('Nomor luar Indonesia diawali + dan kode negara.');
});

test('pesan: penghitung, batas 1.000 karakter, dan contoh yang tidak menghapus ketikan', async ({ page }) => {
  await buka(page);
  await nomor(page).fill('081234567890');
  await pesan(page).fill('👋'.repeat(1000));
  await expect(page.locator('#w-pesan-info')).toHaveText('1.000 dari 1.000 karakter');
  await expect(page.getByRole('button', { name: 'Salin Link' })).toBeEnabled();
  await pesan(page).fill('a'.repeat(1001));
  await expect(page.locator('#w-pesan-info')).toContainText('Pesan terlalu panjang');
  await expect(page.getByRole('button', { name: 'Salin Link' })).toBeDisabled();
  await pesan(page).fill('Ketikan saya');
  await page.getByRole('button', { name: 'Tanya produk' }).click();
  await expect(page.getByText('Ganti pesan yang sudah kamu ketik')).toBeVisible();
  await expect(pesan(page)).toHaveValue('Ketikan saya');
  await expect(page.getByRole('button', { name: 'Batal' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(pesan(page)).toHaveValue('Ketikan saya');
  await expect(pesan(page)).toBeFocused();
  await page.getByRole('button', { name: 'Tanya produk' }).click();
  await page.getByRole('button', { name: 'Ganti Pesan' }).click();
  await expect(pesan(page)).toHaveValue(/Apakah masih tersedia/);
  // contoh yang belum diubah boleh langsung diganti contoh lain
  await page.getByRole('button', { name: 'Pesan barang' }).click();
  await expect(pesan(page)).toHaveValue(/Alamat kirim/);
  await expect(page.locator('#w-lihat strong')).toHaveText(['Barang:', 'Jumlah:', 'Alamat kirim:']);
});

test('salin ditolak browser: link tampil dan sudah terpilih', async ({ page }) => {
  await buka(page);
  await nomor(page).fill('081234567890');
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new DOMException('ditolak', 'NotAllowedError')); });
  await page.getByRole('button', { name: 'Salin Link' }).click();
  await expect(page.getByLabel(/Browser menolak menyalin otomatis/)).toHaveValue(`https://wa.me/${N}`);
  await expect(page.getByLabel(/Browser menolak menyalin otomatis/)).toBeFocused();
});

test('ketikan sebelum JavaScript siap tidak hilang', async ({ page }) => {
  let lepas = () => {};
  const tahan = new Promise<void>((r) => { lepas = r; });
  await page.route(/\/_next\/.*\.js/, async (r) => { await tahan; await r.continue(); });
  await page.goto(at(URL_W), { waitUntil: 'commit' });
  await nomor(page).fill('081234567890');
  await pesan(page).fill('Halo');
  lepas();
  await expect(link(page)).toHaveText(`https://wa.me/${N}?text=Halo`);
});

for (const w of [360, 390, 768, 1440])
  test(`tata letak ${w}px: tombol tidak bergeser, target sentuh 44 px, tanpa gulir samping`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 844 });
    await buka(page);
    const posisi = () => page.evaluate(() => Math.round(document.querySelector('.tb-act')!.getBoundingClientRect().top + scrollY));
    const awal = await posisi();
    for (const v of ['081234567890', '81234567890', '0812', '0812abc', '081234567890 / 081298765432', '6591234567', '0812345678901234', '006281234567890']) {
      await nomor(page).fill(v);
      await nomor(page).blur();
      if (v !== '081234567890') await expect(page.locator('#w-nomor-info:is(.bad,.ask)'), v).toBeVisible();
      expect(await posisi(), v).toBe(awal);
    }
    await nomor(page).fill('081234567890');
    await pesan(page).fill('👋'.repeat(900));
    expect(await posisi(), 'pesan panjang').toBe(awal);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
    const kecil = await page.locator('.tp-c :is(button,input,textarea,a)').evaluateAll((L) => L.filter((e) => e.checkVisibility()).map((e) => [e.textContent || e.id, e.getBoundingClientRect().width, e.getBoundingClientRect().height] as const).filter(([, a, b]) => a < 44 || b < 44));
    expect(kecil).toEqual([]);
  });

for (const w of [390, 1440])
  test(`axe WCAG 2.2 AA: hasil, pertanyaan, dan galat (${w}px)`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await buka(page);
    const cek = async (apa: string) => {
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(r.violations.map((v) => `${apa} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    };
    await cek('awal');
    await nomor(page).fill('081234567890');
    await pesan(page).fill('Halo *kak*');
    await page.getByRole('button', { name: 'Tanya produk' }).click();
    await cek('hasil');
    await nomor(page).fill('81234567890');
    await expect(info(page)).toContainText('Maksudmu');
    await cek('ditanya');
    await nomor(page).fill('0812x');
    await pesan(page).fill('a'.repeat(1001));
    await expect(info(page)).toContainText('Contoh');
    await cek('galat');
  });

test('keyboard dan pembaca layar: urutan fokus dan pengumuman', async ({ page }) => {
  await buka(page);
  await nomor(page).focus();
  await page.keyboard.type('81234567890');
  await expect(page.locator('.tb [role=status]')).toHaveText('Maksudmu +62 812-3456-7890? Tekan tombol Ya untuk memakainya.');
  await page.keyboard.press('Tab');
  await expect(info(page).getByRole('button', { name: 'Ya' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.tb [role=status]')).toHaveText('Link siap untuk +62 812-3456-7890.');
  await page.keyboard.press('Tab');
  await expect(pesan(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Tanya produk' })).toBeFocused();
  for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Salin Link' })).toBeFocused();
});

test.describe('tanpa JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('formulir awal, pesan noscript, dan panduan terlihat; Enter tidak menulis nomor ke URL', async ({ page }) => {
    await page.goto(at(URL_W));
    await expect(page.getByRole('heading', { level: 1, name: 'Link WhatsApp' })).toBeVisible();
    await expect(page.locator('noscript .nojs')).toBeVisible();
    await expect(page.locator('.guide')).toContainText(TOOL_GUIDES.whatsapp.steps[0]);
    await expect(page.getByRole('button', { name: 'Salin Link' })).toBeDisabled();
    await nomor(page).fill('081234567890');
    await nomor(page).press('Enter');
    await expect(page).toHaveURL(at(URL_W));
  });
});
