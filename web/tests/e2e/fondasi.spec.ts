/* Regresi pemisahan DocProviders: unduhan dan peringatan tetap bekerja saat berpindah antara (site), buat, dan 404. */
import { expect, test } from '@playwright/test';
import { at, guard, keepSample } from './helpers';

test('unduh dari hero lalu Edit Dokumen: editor terbuka dengan data yang sama dan bisa mengunduh lagi', async ({ page }) => {
  const ok = guard(page);
  await page.goto(at('/'));
  await page.locator('#hd-no').fill('INV-HERO-9');
  await page.locator('#hd-cu').fill('CV Dari Hero');
  await Promise.all([page.waitForEvent('download'), (async () => {
    await page.locator('.win .bar').getByRole('button', { name: 'PDF' }).click();
    await keepSample(page);
  })()]);
  await page.locator('#ddone').getByRole('button', { name: 'Edit Dokumen' }).click();
  await expect(page).toHaveURL(at('/buat/invoice/'));
  await expect(page.locator('#ddone')).toHaveCount(0);
  await expect(page.locator('#f-no')).toHaveValue('INV-HERO-9');
  await expect(page.locator('#f-custCo')).toHaveValue('CV Dari Hero');
  await Promise.all([page.waitForEvent('download'), (async () => {
    await page.locator('.etop').getByRole('button', { name: 'Unduh PDF' }).click();
    await keepSample(page);
  })()]);
  await expect(page.locator('#ddone')).toBeVisible();
  ok();
});

test('halaman 404 tetap bisa dipakai: pencarian, menu, dan tautan ke editor', async ({ page }) => {
  await page.goto(at('/tidak-ada/'));
  await page.getByRole('button', { name: 'Cari dokumen' }).click();
  await page.locator('#q-dlg').fill('kwitansi');
  await page.locator('#q-dlg').press('Enter');
  await expect(page).toHaveURL(at('/buat/kuitansi/'));
  await expect(page.locator('#form')).toBeVisible();
});

test('guard menolak POST, PUT, dan sendBeacon walau ke asal sendiri', async ({ page }) => {
  const caught = async (send: (u: string) => unknown) => {
    const p = await page.context().newPage();
    const ok = guard(p);
    await p.goto(at('/tentang/'));
    await p.evaluate(send, at('/robots.txt'));
    await p.waitForTimeout(200);
    let msg = '';
    try { ok(); } catch (e) { msg = String(e); }
    await p.close();
    return msg;
  };
  expect(await caught((u) => fetch(u))).toBe('');
  expect(await caught((u) => fetch(u, { method: 'POST', body: '1' }).catch(() => 0))).toContain('Pengiriman data: POST');
  expect(await caught((u) => fetch(u, { method: 'PUT', body: '1' }).catch(() => 0))).toContain('Pengiriman data: PUT');
  expect(await caught((u) => navigator.sendBeacon(u, '1'))).toContain('Pengiriman data: sendBeacon');
});
