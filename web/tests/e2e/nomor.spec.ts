/* Nomor otomatis tidak bentrok dengan draf tersimpan: dokumen terkait, Buat Dokumen Baru, dan Gandakan. */
import { expect, test, type Page } from '@playwright/test';
import { at, guard, openEditor, savedDrafts } from './helpers';

const nos = async (page: Page, doc: string) => (await savedDrafts(page)).filter((r) => r.doc === doc).map((r) => r.state.data.no).sort();
const saveNew = async (page: Page, no: string, asNew = false) => {
  await page.locator('#f-no').fill(no);
  await page.keyboard.press('ControlOrMeta+s');
  if (asNew) await page.locator('#dask').getByRole('button', { name: 'Simpan sebagai Draf Baru' }).click();
  await expect(page.locator('#stat')).toHaveText('Draf tersimpan');
};
/** Kuitansi kosong KWT-0001 dan KWT-0002 tersimpan, lalu KWT-0001 dibuka lagi dari Draf Saya. */
const twoReceipts = async (page: Page) => {
  await openEditor(page, 'kuitansi');
  await page.getByRole('button', { name: 'Kosongkan' }).click();
  await page.locator('#f-custCo').fill('PT Satu');
  await page.locator('#f-amount').fill('100000');
  await page.locator('#f-for').fill('Jasa');
  await saveNew(page, 'KWT-0001');
  await saveNew(page, ' kwt-0002 ', true);
  await page.goto(at('/draf/'));
  await page.getByRole('button', { name: 'Buka Kuitansi KWT-0001' }).click();
  await expect(page.locator('#f-no')).toHaveValue('KWT-0001');
};
const unduh = async (page: Page) => {
  await Promise.all([page.waitForEvent('download'), page.locator('.etop').getByRole('button', { name: 'Unduh PDF' }).click()]);
  await expect(page.locator('#ddone')).toBeVisible();
};

test('kuitansi dari invoice baru melewati nomor draf yang sudah ada', async ({ page }) => {
  const ok = guard(page);
  await twoReceipts(page);
  await page.locator('.etop').getByRole('link', { name: 'Kembali ke semua dokumen' }).click();
  await page.locator('main a[href$="/buat/invoice/"]').first().click();
  await expect(page.locator('#form')).toBeVisible();
  await page.getByRole('button', { name: 'Kosongkan' }).click();
  await page.locator('#f-no').fill('INV-0009');
  await page.locator('#sh-biz').click();
  await page.locator('#f-biz').fill('Toko Asli');
  await page.locator('#sh-cust').click();
  await page.locator('#f-custCo').fill('PT Tiga');
  await page.locator('#sh-items').click();
  await page.locator('#f-items-0-name').fill('Jasa');
  await page.locator('#f-items-0-price').fill('250000');
  await unduh(page);
  await page.locator('#ddone').getByRole('button', { name: 'Buat Kuitansi' }).click();
  await expect(page).toHaveURL(at('/buat/kuitansi/'));
  await expect(page.locator('#f-custCo')).toHaveValue('PT Tiga');
  await expect(page.locator('#f-no')).toHaveValue('KWT-0003');
  ok();
});

test('Buat Dokumen Baru melewati nomor draf; nomor yang diketik sendiri tidak diubah', async ({ page }) => {
  const ok = guard(page);
  await twoReceipts(page);
  await page.locator('#sh-biz').click();
  await page.locator('#f-biz').fill('Toko Asli');
  await unduh(page);
  await page.locator('#ddone').getByRole('button', { name: 'Buat Dokumen Baru' }).click();
  await expect(page.locator('#f-no')).toHaveValue('KWT-0003');
  await page.locator('#f-no').fill('KWT-0002');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(page.locator('#stat')).toHaveText('Draf tersimpan');
  expect(await nos(page, 'kuitansi')).toEqual([' kwt-0002 ', 'KWT-0001', 'KWT-0002']);
  ok();
});

test('Gandakan melewati nomor draf, juga saat diklik ganda', async ({ page }) => {
  const ok = guard(page);
  await twoReceipts(page);
  await page.goto(at('/draf/'));
  await page.getByRole('button', { name: 'Gandakan Kuitansi KWT-0001' }).click();
  await expect(page.locator('#toasts')).toContainText('Kuitansi KWT-0003');
  await expect(page.locator('.dlr')).toHaveCount(3);
  await page.getByRole('button', { name: 'Gandakan Kuitansi KWT-0001' }).dblclick();
  await expect(page.locator('#toasts')).toContainText('Kuitansi KWT-0004');
  const L = await nos(page, 'kuitansi');
  expect(new Set(L).size).toBe(L.length);
  ok();
});
