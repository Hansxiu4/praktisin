/* Bug A: dokumen terkait tidak membuka draf pelanggan lama. Bug B: draf tanpa nomor tidak tertimpa diam-diam. */
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { at, guard, openEditor, savedDrafts } from './helpers';

const download = async (page: Page, trigger: () => Promise<void>) => {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20_000 }), trigger()]);
  return { name: dl.suggestedFilename(), buf: readFileSync((await dl.path())!) };
};
const ask = (page: Page) => page.locator('#dask');
const items = [{ name: 'Jasa desain', desc: '', qty: 1, unit: 'paket', price: 500000 }];
const INVOICE = { v: 1, tpl: 'minimal', accent: null, font: null, logoSize: 44, paper: 'A4', show: {}, sample: false, data: { no: 'INV-0001', biz: 'Toko Asli', custCo: 'PT Pertama', items, signer: 'Budi' } };

/** Invoice asli INV-0001 untuk PT Pertama sebagai draf (sekali, sebelum skrip situs berjalan). */
const seed = (page: Page) => page.addInitScript((v) => {
  if (sessionStorage.getItem('seeded')) return;
  sessionStorage.setItem('seeded', '1');
  localStorage.setItem('praktisin.draf.invoice', v);
}, JSON.stringify(INVOICE));

const open = async (page: Page, sel: string) => {
  if (!(await page.locator(sel).isVisible())) await page.locator(`#sh-${sel === '#f-custCo' ? 'cust' : 'items'}`).click();
};
/** Unduh invoice lalu Buat Kuitansi dari dialog sukses. */
const toKuitansi = async (page: Page) => {
  await download(page, () => page.locator('.etop').getByRole('button', { name: 'Unduh PDF' }).click());
  await page.locator('#ddone').getByRole('button', { name: 'Buat Kuitansi' }).click();
};
/** Tunggu editor kuitansi siap. */
const onKuitansi = async (page: Page) => {
  await expect(page).toHaveURL(at('/buat/kuitansi/'));
  await expect(page.locator('#f-for')).toBeVisible();
};
/** Kembali ke editor invoice lewat tautan (navigasi klien; keadaan di memori tetap). */
const backToInvoice = async (page: Page, leave?: 'Keluar Tanpa Menyimpan') => {
  await page.locator('.etop').getByRole('link', { name: 'Kembali ke semua dokumen' }).click();
  if (leave) await ask(page).getByRole('button', { name: leave }).click();
  await expect(page).toHaveURL(at('/dokumen/'));
  await page.locator('main a[href$="/buat/invoice/"]').first().click();
  await expect(page).toHaveURL(at('/buat/invoice/'));
  await expect(page.locator('#form')).toBeVisible();
};
const invoice2 = async (page: Page) => {
  await page.locator('#f-no').fill('INV-0002');
  await open(page, '#f-custCo');
  await page.locator('#f-custCo').fill('PT Kedua');
  await open(page, '#f-items-0-price');
  await page.locator('#f-items-0-price').fill('750000');
};
const kw = async (page: Page) => ({
  no: await page.locator('#f-no').inputValue(),
  cust: await page.locator('#f-custCo').inputValue(),
  for: await page.locator('#f-for').inputValue(),
  amount: await page.locator('#f-amount').inputValue(),
});
const kuitansiDrafts = async (page: Page) => (await savedDrafts(page)).filter((r) => r.doc === 'kuitansi').map((r) => [r.state.data.custCo, r.state.data.for, r.state.data.no]).sort();
const NEW_MSG = 'Dokumen baru dibuat dari data sebelumnya. Draf lama tidak berubah.';

for (const reload of [false, true])
  test(`A. invoice kedua lalu Buat Kuitansi: kuitansi baru PT Kedua, draf kuitansi pertama utuh${reload ? ' (dengan muat ulang)' : ''}`, async ({ page }) => {
    const ok = guard(page);
    await seed(page);
    await openEditor(page, 'invoice');
    await expect(page.locator('#f-no')).toHaveValue('INV-0001');
    await toKuitansi(page);
    await onKuitansi(page);
    const k1 = await kw(page);
    expect([k1.cust, k1.for, k1.amount]).toEqual(['PT Pertama', 'Pembayaran invoice INV-0001', '500.000']);
    await page.keyboard.press('ControlOrMeta+s');
    await expect(page.locator('#stat')).toHaveText('Draf tersimpan');
    if (reload) await page.reload();
    await backToInvoice(page);
    await expect(page.locator('#f-no')).toHaveValue('INV-0001');
    await invoice2(page);
    await toKuitansi(page);
    await onKuitansi(page);
    await expect(page.locator('#toasts')).toContainText(NEW_MSG);
    const k2 = await kw(page);
    expect(k2).toEqual({ no: 'KWT-0002', cust: 'PT Kedua', for: 'Pembayaran invoice INV-0002', amount: '750.000' });
    expect(k1.no).toBe('KWT-0001');
    await expect(page.locator('#stat')).toHaveText('Belum disimpan');
    expect(await kuitansiDrafts(page)).toEqual([['PT Pertama', 'Pembayaran invoice INV-0001', 'KWT-0001']]);
    await page.keyboard.press('ControlOrMeta+s');
    await expect(page.locator('#toasts')).toContainText('Draf baru disimpan');
    expect(await kuitansiDrafts(page)).toEqual([['PT Kedua', 'Pembayaran invoice INV-0002', 'KWT-0002'], ['PT Pertama', 'Pembayaran invoice INV-0001', 'KWT-0001']]);
    // invoice asal tidak berubah oleh pembuatan kuitansi
    expect((await savedDrafts(page)).find((r) => r.doc === 'invoice')!.state.data.no).toBe('INV-0001');
    await page.goto(at('/draf/'));
    await expect(page.locator('.dlr', { hasText: 'Kuitansi KWT-0001' })).toContainText('PT Pertama');
    await expect(page.locator('.dlr', { hasText: 'Kuitansi KWT-0002' })).toContainText('PT Kedua');
    ok();
  });

test('A. Urungkan mengembalikan kuitansi lama beserta id drafnya', async ({ page }) => {
  await seed(page);
  await openEditor(page, 'invoice');
  await toKuitansi(page);
  await onKuitansi(page);
  await page.keyboard.press('ControlOrMeta+s');
  await expect(page.locator('#stat')).toHaveText('Draf tersimpan');
  await backToInvoice(page);
  await invoice2(page);
  await toKuitansi(page);
  await onKuitansi(page);
  await page.locator('#toasts .toast', { hasText: NEW_MSG }).getByRole('button', { name: 'Urungkan' }).click();
  await expect(page.locator('#f-custCo')).toHaveValue('PT Pertama');
  await expect(page.locator('#f-no')).toHaveValue('KWT-0001');
  await expect(page.locator('#stat')).toHaveText('Draf tersimpan');
  await page.locator('#f-place').fill('Bandung');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(page.locator('#toasts')).toContainText('Draf diperbarui');
  expect((await kuitansiDrafts(page)).length).toBe(1);
});

for (const pick of ['Batal', 'Buat Tanpa Menyimpan', 'Simpan lalu Buat Baru'] as const)
  test(`A. tujuan punya perubahan belum disimpan: ${pick}`, async ({ page }) => {
    await seed(page);
    await openEditor(page, 'invoice');
    await toKuitansi(page);
    await onKuitansi(page);
    await page.locator('#f-custCo').fill('PT Belum Simpan');
    await backToInvoice(page, 'Keluar Tanpa Menyimpan');
    await invoice2(page);
    await toKuitansi(page);
    await expect(ask(page)).toContainText('Kuitansi');
    await expect(ask(page).getByRole('button', { name: 'Simpan lalu Buat Baru' })).toHaveClass(/pri/);
    await ask(page).getByRole('button', { name: pick }).click();
    if (pick === 'Batal') {
      await expect(page).toHaveURL(at('/buat/invoice/'));
      expect(await kuitansiDrafts(page)).toEqual([]);
      await expect(page.locator('#toasts')).not.toContainText(NEW_MSG);
      return;
    }
    await expect(page).toHaveURL(at('/buat/kuitansi/'));
    await expect(page.locator('#f-custCo')).toHaveValue('PT Kedua');
    await expect(page.locator('#f-for')).toHaveValue('Pembayaran invoice INV-0002');
    await expect(page.locator('#toasts')).toContainText(NEW_MSG);
    expect(await kuitansiDrafts(page)).toEqual(pick === 'Simpan lalu Buat Baru' ? [['PT Belum Simpan', 'Pembayaran invoice INV-0001', 'KWT-0001']] : []);
  });

test('A. Batal: kuitansi yang belum disimpan tetap utuh di memori', async ({ page }) => {
  await seed(page);
  await openEditor(page, 'invoice');
  await toKuitansi(page);
  await onKuitansi(page);
  await page.locator('#f-custCo').fill('PT Belum Simpan');
  await backToInvoice(page, 'Keluar Tanpa Menyimpan');
  await invoice2(page);
  await toKuitansi(page);
  await ask(page).getByRole('button', { name: 'Batal' }).click();
  await expect(page).toHaveURL(at('/buat/invoice/'));
  // pindah ke kuitansi lewat navigasi klien: isian lama masih ada
  await page.locator('.etop').getByRole('link', { name: 'Kembali ke semua dokumen' }).click();
  await ask(page).getByRole('button', { name: 'Keluar Tanpa Menyimpan' }).click();
  await page.locator('main a[href$="/buat/kuitansi/"]').first().click();
  await expect(page.locator('#f-custCo')).toHaveValue('PT Belum Simpan');
  await expect(page.locator('#f-for')).toHaveValue('Pembayaran invoice INV-0001');
});

test('B. lamaran PT Alfa lalu PT Beta menghasilkan dua draf; teks menyebut kolom yang berubah', async ({ page }) => {
  const ok = guard(page);
  await openEditor(page, 'surat-lamaran-kerja');
  await page.locator('#f-co').fill('PT Alfa');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(page.locator('#stat')).toHaveText('Draf tersimpan');
  await page.locator('#f-co').fill('PT Beta');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(ask(page).getByRole('heading')).toHaveText('Nama perusahaan berubah');
  await expect(ask(page)).toContainText('“PT Alfa”');
  await expect(ask(page)).toContainText('“PT Beta”');
  await expect(ask(page)).not.toContainText('nomor');
  await ask(page).getByRole('button', { name: 'Simpan sebagai Draf Baru' }).click();
  await expect(page.locator('#stat')).toHaveText('Draf tersimpan');
  await expect(page.locator('#toasts')).toContainText('Draf baru disimpan');
  expect((await savedDrafts(page)).map((r) => r.state.data.co).sort()).toEqual(['PT Alfa', 'PT Beta']);
  // Perbarui Draf Ini mengganti draf yang sedang dibuka saja
  await page.locator('#f-pos').fill('Manajer');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(ask(page).getByRole('heading')).toHaveText('Posisi yang dilamar berubah');
  await ask(page).getByRole('button', { name: 'Perbarui Draf Ini' }).click();
  await expect(page.locator('#toasts')).toContainText('Draf diperbarui');
  await expect(page.locator('#stat')).toHaveText('Draf tersimpan');
  expect((await savedDrafts(page)).map((r) => [r.state.data.co, r.state.data.pos]).sort()).toEqual([['PT Alfa', 'Staf Administrasi'], ['PT Beta', 'Manajer']]);
  ok();
});

test('B. CV: nama berubah ditanya; sertifikat: nama penerima berubah ditanya', async ({ page }) => {
  await openEditor(page, 'cv');
  await page.locator('#f-name').fill('Nadia');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(page.locator('#stat')).toHaveText('Draf tersimpan');
  await page.locator('#f-name').fill('Sari');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(ask(page).getByRole('heading')).toHaveText('Nama lengkap berubah');
  await ask(page).getByRole('button', { name: 'Simpan sebagai Draf Baru' }).click();
  await expect(page.locator('#stat')).toHaveText('Draf tersimpan');
  await expect(page.locator('#toasts')).toContainText('Draf baru disimpan');
  await openEditor(page, 'sertifikat');
  await page.locator('#f-name').fill('Bagas');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(page.locator('#stat')).toHaveText('Draf tersimpan');
  await page.locator('#f-name').fill('Sari');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(ask(page).getByRole('heading')).toHaveText('Nama penerima berubah');
  await ask(page).getByRole('button', { name: 'Simpan sebagai Draf Baru' }).click();
  await expect(page.locator('#stat')).toHaveText('Draf tersimpan');
  await expect(page.locator('#toasts')).toContainText('Draf baru disimpan');
  expect((await savedDrafts(page)).map((r) => [r.doc, r.state.data.name]).sort()).toEqual([['cv', 'Nadia'], ['cv', 'Sari'], ['sertifikat', 'Bagas'], ['sertifikat', 'Sari']]);
});
