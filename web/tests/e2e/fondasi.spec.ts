/* Regresi pemisahan DocProviders: unduhan dan peringatan tetap bekerja saat berpindah antara (site), buat, dan 404. */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Dialog, type Page } from '@playwright/test';
import { at, BASE, guard, keepSample, openEditor, savedDrafts } from './helpers';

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

/* ---------- dokumen dan tools: berpindah tanpa kehilangan isian ---------- */

const keTool = async (page: Page) => {
  await page.locator('#foot').getByRole('link', { name: 'Semua Tools' }).click();
  await page.locator('#tgrid').getByRole('link', { name: /Terbilang Rupiah/ }).click();
  await expect(page).toHaveURL(at('/tools/terbilang-rupiah/'));
  await expect(page.locator('#t-angka')).toBeVisible();
};
/** Dari halaman tool ke editor lewat menu "Buat Dokumen" (navigasi klien). */
const keDokumen = async (page: Page, nama: RegExp) => {
  await page.locator('#megab').click();
  await page.locator('#mega').getByRole('link', { name: nama }).click();
  await expect(page.locator('#form')).toBeVisible();
};
/** true bila browser meminta konfirmasi saat halaman dimuat ulang. */
const ditahan = async (page: Page) => {
  let n = 0;
  const f = (d: Dialog) => { if (d.type() === 'beforeunload') n++; void d.dismiss(); };
  page.on('dialog', f);
  await page.evaluate(() => { setTimeout(() => location.reload(), 0); });
  await page.waitForTimeout(500);
  page.off('dialog', f);
  return n > 0;
};

test('ubah invoice, buka tool, kembali: isian utuh, peringatan tutup tab bekerja di /tools/, dan Urungkan tetap bisa', async ({ page }) => {
  const ok = guard(page);
  await openEditor(page, 'invoice');
  await page.locator('#f-no').fill('INV-BELUM-SIMPAN');
  await page.getByRole('link', { name: 'Kembali ke semua dokumen' }).click();
  await page.getByRole('button', { name: 'Keluar Tanpa Menyimpan' }).click();
  await expect(page).toHaveURL(at('/dokumen/'));
  await keTool(page);
  await page.locator('#t-angka').fill('1.500');
  await expect(page.locator('#t-hasil')).toHaveText('Seribu lima ratus rupiah');
  expect(await ditahan(page)).toBe(true);
  await expect(page.locator('#t-angka')).toHaveValue('1.500');
  await keDokumen(page, /Invoice/);
  await expect(page.locator('#f-no')).toHaveValue('INV-BELUM-SIMPAN');
  await expect(page.locator('#stat')).toHaveText('Belum disimpan');
  await page.getByRole('button', { name: 'Atur Ulang Formulir' }).click();
  await page.getByRole('button', { name: 'Kosongkan Formulir' }).click();
  await expect(page.locator('#f-no')).toHaveValue('INV-0001');
  await page.locator('#toasts').getByRole('button', { name: 'Urungkan' }).click();
  await expect(page.locator('#f-no')).toHaveValue('INV-BELUM-SIMPAN');
  ok();
});

test('tool dibuka langsung: tidak ada isian dokumen, jadi tanpa peringatan tutup tab', async ({ page }) => {
  const ok = guard(page);
  await page.goto(at('/tools/terbilang-rupiah/'));
  await page.locator('#t-angka').fill('5');
  await expect(page.locator('#t-hasil')).toHaveText('Lima rupiah');
  expect(await ditahan(page)).toBe(false);
  ok();
});

test('panduan kuitansi ke tool: ditanya simpan dulu; data dari invoice tetap terbawa ke kuitansi sesudahnya', async ({ page }) => {
  const ok = guard(page);
  await openEditor(page, 'kuitansi');
  await page.locator('#f-no').fill('KWT-7777');
  await page.locator('.guide').getByRole('link', { name: 'Terbilang Rupiah' }).click();
  await expect(page.locator('#dask')).toContainText('Simpan draf sebelum keluar?');
  await page.getByRole('button', { name: 'Simpan dan Keluar' }).click();
  await expect(page).toHaveURL(at('/tools/terbilang-rupiah/'));
  await expect(page.locator('#toasts')).toContainText('Draf baru disimpan di browser ini.');
  await keDokumen(page, /Invoice/);
  await page.locator('#f-no').fill('INV-4242');
  await Promise.all([page.waitForEvent('download'), (async () => {
    await page.locator('.etop').getByRole('button', { name: 'Unduh PDF' }).click();
    await keepSample(page);
  })()]);
  await page.locator('#ddone').getByRole('button', { name: 'Buat Kuitansi' }).click();
  await expect(page).toHaveURL(at('/buat/kuitansi/'));
  await expect(page.locator('#f-for')).toHaveValue(/INV-4242/);
  await expect(page.locator('#f-no')).not.toHaveValue('KWT-7777');
  expect((await savedDrafts(page)).map((r) => [r.doc, r.state.data.no])).toEqual([['kuitansi', 'KWT-7777']]);
  ok();
});

test('Draf Saya dari halaman tool: draf tampil dan terbuka', async ({ page }) => {
  const ok = guard(page);
  await openEditor(page, 'kuitansi');
  await page.locator('#f-no').fill('KWT-DRAF-1');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(page.locator('#stat')).toHaveText('Draf tersimpan');
  await page.locator('.guide').getByRole('link', { name: 'Terbilang Rupiah' }).click();
  await expect(page).toHaveURL(at('/tools/terbilang-rupiah/'));
  expect(await ditahan(page)).toBe(false); // halaman dimuat ulang: store dokumen tidak ada lagi
  await page.locator('#nav').getByRole('link', { name: 'Draf Saya' }).click();
  await expect(page).toHaveURL(at('/draf/'));
  await expect(page.locator('main')).toContainText('KWT-DRAF-1');
  await page.locator('.dlr').getByRole('button', { name: /^Buka/ }).click();
  await expect(page).toHaveURL(at('/buat/kuitansi/'));
  await expect(page.locator('#f-no')).toHaveValue('KWT-DRAF-1');
  ok();
});

test('pencarian: tool dan dokumen tampil dengan label jenis, Enter membuka tool', async ({ page }) => {
  const ok = guard(page);
  await page.goto(at('/'));
  const q = page.locator('#q-home'), o = page.locator('#q-home-l [role=option]');
  await q.fill('terbilang');
  await expect(o).toHaveCount(2);
  await expect(o.nth(0)).toContainText('Terbilang Rupiah');
  await expect(o.nth(0).locator('.knd')).toHaveText('Tool');
  await expect(o.nth(1)).toContainText('Kuitansi');
  await expect(o.nth(1).locator('.knd')).toHaveText('Dokumen');
  await q.press('Enter');
  await expect(page).toHaveURL(at('/tools/terbilang-rupiah/'));
  ok();
});

test('mulai 3 tool: /tools/ diindeks, ditautkan dari navbar, menu HP, beranda, dan kaki halaman, tanpa "segera hadir"', async ({ page, request }) => {
  const daftar = `a[href="${at('/tools/')}"]`;
  await page.goto(at('/'));
  await page.locator('#nav nav').getByRole('link', { name: 'Tools', exact: true }).click();
  await expect(page).toHaveURL(at('/tools/'));
  await expect(page.locator('#nav nav [aria-current=page]')).toHaveText('Tools');
  await expect(page.locator('meta[name=robots]')).toHaveCount(0);
  await expect(page.locator('#tgrid h2')).toHaveText(['Gambar', 'PDF', 'Video', 'Dokumen massal', 'File', 'Teks dan QR']);
  await expect(page.locator('#tgrid .dc h3')).toHaveText(['Kompres Gambar', 'Pas Foto', 'HEIC ke JPG', 'PNG ke JPG', 'JPG ke PNG', 'Ubah Ukuran Gambar', 'DNG ke JPG', 'Gabung PDF', 'Kompres PDF', 'Gambar ke PDF', 'PDF ke Gambar', 'Atur PDF', 'Nomor dan Watermark PDF', 'Kunci PDF', 'Kompres Video', 'Potong Video', 'Ambil Audio dari Video', 'Sertifikat Massal', 'Buat dan Buka ZIP', 'QR Code Generator', 'Link WhatsApp', 'Terbilang Rupiah']);
  await expect(page.locator('main')).not.toContainText(/segera/i);
  await page.locator('#tgrid').getByRole('link', { name: /Terbilang Rupiah/ }).click();
  await expect(page).toHaveURL(at('/tools/terbilang-rupiah/'));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(at('/'));
  const B = page.locator('section[aria-labelledby=h-tools]');
  await expect(B.locator('.dc h3')).toHaveText(['Gabung PDF', 'Kompres PDF', 'Gambar ke PDF', 'Kompres Gambar', 'PDF ke Gambar', 'Pas Foto']);
  await expect(B.locator(daftar)).toHaveCount(1);
  await expect(page.locator('#foot').locator(daftar)).toHaveCount(1);
  await expect(page.locator(`#foot a[href^="${at('/tools/')}"]`)).toHaveText(['Gabung PDF', 'Kompres PDF', 'Gambar ke PDF', 'Kompres Gambar', 'Semua Tools']);
  await expect(page.locator('main')).not.toContainText(/segera hadir/i);
  await page.getByRole('button', { name: 'Buka menu' }).click();
  await page.locator('#dnav').locator(daftar).click();
  await expect(page).toHaveURL(at('/tools/'));
  const map = await (await request.get(at('/sitemap.xml'))).text();
  for (const p of ['/tools/', '/tools/terbilang-rupiah/', '/tools/link-whatsapp/', '/tools/qr-code/', '/tools/png-ke-jpg/', '/tools/jpg-ke-png/', '/tools/gambar-ke-pdf/', '/tools/gabung-pdf/', '/tools/heic-ke-jpg/', '/tools/dng-ke-jpg/', '/tools/kompres-gambar/', '/tools/ubah-ukuran-gambar/', '/tools/pas-foto/', '/tools/atur-pdf/', '/tools/pdf-ke-gambar/', '/tools/kompres-pdf/', '/tools/sertifikat-massal/', '/tools/nomor-watermark-pdf/', '/tools/kunci-pdf/', '/tools/zip/', '/tools/kompres-video/', '/tools/potong-video/', '/tools/ambil-audio/']) expect(map).toContain(p + '</loc>');
});

/* ---------- navbar di laptop: menu tidak menimpa logo atau ikon pencarian ---------- */

/** Semua lebar 1021 sampai 1440 px, dibagi empat uji agar masing-masing jauh dari batas waktu di mesin lambat. */
const LEBAR = [[1021, 1125], [1126, 1230], [1231, 1335], [1336, 1440]];
/** Ukur navbar di setiap lebar dari `dari` sampai `ke`. */
const navbarMuat = async (page: Page, menu: number, dari: number, ke: number) => {
  await expect(page.locator('#nav nav li')).toHaveCount(menu);
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const salah: string[] = [];
  for (let w = dari; w <= ke; w++) {
    await page.setViewportSize({ width: w, height: 700 });
    const u = await page.evaluate(() => {
      const r = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      return { lebar: innerWidth, logo: r('#nav .logo').right, kiri: r('#nav nav').left, kanan: r('#nav nav').right, cari: r('#nav .end .ib').left };
    });
    expect(u.lebar).toBe(w);
    if (!(u.kiri >= u.logo && u.kanan <= u.cari)) salah.push(`${w}px: logo ${u.logo}, menu ${u.kiri} sampai ${u.kanan}, ikon pencarian ${u.cari}`);
  }
  expect(salah, salah.join('\n')).toEqual([]);
};

for (const [dari, ke] of LEBAR) test(`navbar 7 menu di halaman asli muat di setiap lebar ${dari} sampai ${ke} px`, async ({ page }) => {
  const ok = guard(page);
  await page.goto(at('/'));
  await navbarMuat(page, 7, dari, ke);
  ok();
});

test.describe('navbar tanpa Tools', () => {
  /* Tautan Tools hilang lagi bila tool aktif kurang dari 3. Header di HTML beranda diganti hasil render React sebelum
     sampai ke browser; tanpa JavaScript, hidrasi tidak mengembalikannya ke 7 menu. */
  test.use({ javaScriptEnabled: false });

  for (const [dari, ke] of LEBAR) test(`navbar 6 menu hasil render React muat di setiap lebar ${dari} sampai ${ke} px`, async ({ page }) => {
    const nav = JSON.parse(execFileSync(process.execPath, ['--import', 'tsx', 'tests/e2e/navbar.tsx'], {
      encoding: 'utf8', env: { ...process.env, NODE_ENV: 'production', __NEXT_ROUTER_BASEPATH: BASE, __NEXT_TRAILING_SLASH: 'true' },
    })) as { enam: string; tujuh: string };
    const asli = readFileSync(join('out', 'index.html'), 'utf8');
    // render di Node harus sama persis dengan hasil build, agar versi 6 menu juga mewakili produksi
    expect(asli.split(nav.tujuh)).toHaveLength(2);
    await page.route((u) => u.pathname === at('/'), (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: asli.replace(nav.tujuh, () => nav.enam) }));
    await page.goto(at('/'));
    await expect(page.locator('#nav nav').getByRole('link', { name: 'Tools', exact: true })).toHaveCount(0);
    await navbarMuat(page, 6, dari, ke);
  });
});
