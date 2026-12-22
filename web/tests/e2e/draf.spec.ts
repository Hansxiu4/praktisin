/* Banyak draf per jenis dokumen (IndexedDB), migrasi draf lama dari localStorage, draf rusak, dan halaman Draf Saya.
   Huruf di nama uji mengikuti daftar uji a-l pada rancangan. */
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { at, guard, keepSample, openEditor, savedDrafts } from './helpers';

const download = async (page: Page, trigger: () => Promise<void>) => {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20_000 }), trigger()]);
  return { name: dl.suggestedFilename(), buf: readFileSync((await dl.path())!) };
};


const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
/** tpl pertama, kertas pertama, kolom gambar, dan slug tiap jenis dokumen */
const DOCS: Record<string, [string, string, string, string]> = {
  invoice: ['minimal', 'A4', 'logo', 'invoice'], kuitansi: ['classic', 'A5L', 'logo', 'kuitansi'], penawaran: ['modern', 'A4', 'logo', 'surat-penawaran'],
  suratjalan: ['corporate', 'A4', 'logo', 'surat-jalan'], nota: ['modern', 'A5', 'logo', 'nota-penjualan'], cv: ['modern', 'A4', 'photo', 'cv'],
  lamaran: ['formal', 'A4', 'signImg', 'surat-lamaran-kerja'], sertifikat: ['elegant', 'A4L', 'logo', 'sertifikat'], resmi: ['formal', 'A4', 'logo', 'surat-resmi'],
};
const base = { v: 1, accent: null, font: null, logoSize: 44, paper: 'A4', show: {}, sample: false };
const items = [{ name: 'Jasa desain', desc: '', qty: 1, unit: 'paket', price: 500000 }];
/** Draf lama satu jenis (format sebelum IndexedDB), dengan gambar dan font lora. */
const old = (doc: string) => {
  const [tpl, paper, img] = DOCS[doc];
  return { ...base, tpl, paper, font: 'lora', accent: '#0F766E', data: { no: 'LAMA-' + doc, [img]: { src: PNG, w: 1, h: 1 }, ...(doc === 'invoice' ? { items, biz: 'Toko Lama', custCo: 'PT Lama' } : {}) } };
};

/** Taruh draf lama di localStorage sekali, sebelum skrip situs berjalan. */
const legacy = (page: Page, L: Record<string, string>) => page.addInitScript((L) => {
  if (sessionStorage.getItem('seeded')) return;
  sessionStorage.setItem('seeded', '1');
  for (const [k, v] of Object.entries(L)) localStorage.setItem('praktisin.draf.' + k, v);
}, L);

const drafts = savedDrafts;
const byNo = async (page: Page) => Object.fromEntries((await drafts(page)).map((r) => [String(r.state.data.no), r]));
const lsKeys = (page: Page) => page.evaluate(() => Object.keys(localStorage).sort());

const save = async (page: Page, msg: string | RegExp) => {
  await page.keyboard.press('ControlOrMeta+s');
  await expect(page.locator('#toasts')).toContainText(msg);
  await expect(page.locator('#stat')).toHaveText('Draf tersimpan');
};
const ask = (page: Page) => page.locator('#dask');
/** Isi nama pelanggan; buka dulu bagian Informasi pelanggan bila tertutup. */
const cust = async (page: Page, v: string) => {
  if (!(await page.locator('#f-custCo').isVisible())) await page.locator('#sh-cust').click();
  await page.locator('#f-custCo').fill(v);
};

test('a. simpan INV-A, Buat Dokumen Baru, simpan INV-B, muat ulang: keduanya ada dan isinya benar', async ({ page }) => {
  const ok = guard(page);
  await openEditor(page, 'invoice');
  await page.locator('#f-no').fill('INV-A');
  await cust(page, 'PT Alfa');
  await save(page, 'Draf baru disimpan di browser ini.');
  await download(page, async () => { await page.locator('.etop').getByRole('button', { name: 'Unduh PDF' }).click(); await keepSample(page); });
  await page.locator('#ddone').getByRole('button', { name: 'Buat Dokumen Baru' }).click();
  await expect(page.locator('#stat')).toHaveText('Belum disimpan');
  await page.locator('#f-no').fill('INV-B');
  await cust(page, 'PT Beta');
  await save(page, 'Draf baru disimpan di browser ini.');
  await page.reload();
  await expect(page.locator('#f-no')).toHaveValue('INV-B');
  await expect(page.locator('#stat')).toHaveText('Draf tersimpan');
  const R = await byNo(page);
  expect(Object.keys(R).sort()).toEqual(['INV-A', 'INV-B']);
  expect(R['INV-A'].state.data.custCo).toBe('PT Alfa');
  expect(R['INV-B'].state.data.custCo).toBe('PT Beta');
  expect(R['INV-A'].name).toBe('Invoice INV-A');
  await page.goto(at('/draf/'));
  await expect(page.locator('.dlr h2')).toHaveText(['Invoice INV-B', 'Invoice INV-A']);
  await expect(page.locator('.dlr').first()).toContainText('PT Beta');
  ok();
});

test('b. buka INV-A, ganti nomor jadi INV-B, simpan sebagai draf baru: INV-A tidak berubah', async ({ page }) => {
  const ok = guard(page);
  await openEditor(page, 'invoice');
  await page.locator('#f-no').fill('INV-A');
  await save(page, 'Draf baru disimpan');
  const A = (await byNo(page))['INV-A'];
  await page.reload();
  await expect(page.locator('#f-no')).toHaveValue('INV-A');
  await page.locator('#f-no').fill('INV-B');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(ask(page)).toContainText('Nomor dokumen berubah');
  await expect(ask(page)).toContainText('INV-A');
  // Batal: tidak ada yang tersimpan
  await ask(page).getByRole('button', { name: 'Batal' }).click();
  await expect(page.locator('#stat')).toHaveText('Belum disimpan');
  expect(Object.keys(await byNo(page))).toEqual(['INV-A']);
  await page.keyboard.press('ControlOrMeta+s');
  await ask(page).getByRole('button', { name: 'Simpan sebagai Draf Baru' }).click();
  await expect(page.locator('#toasts')).toContainText('Draf baru disimpan');
  let R = await byNo(page);
  expect(R['INV-A']).toEqual(A);
  expect(R['INV-B'].id).not.toBe(A.id);
  // draf yang terbuka sekarang INV-B: ganti nomor lagi lalu Perbarui Draf Ini menimpa INV-B, bukan INV-A
  await page.locator('#f-no').fill('INV-C');
  await page.keyboard.press('ControlOrMeta+s');
  await ask(page).getByRole('button', { name: 'Perbarui Draf Ini' }).click();
  await expect(page.locator('#toasts')).toContainText('Draf diperbarui');
  R = await byNo(page);
  expect(Object.keys(R).sort()).toEqual(['INV-A', 'INV-C']);
  expect(R['INV-A']).toEqual(A);
  // Simpan sebagai Draf Baru dari menu draf
  await page.getByRole('button', { name: 'Opsi draf lainnya' }).click();
  await page.getByRole('menuitem', { name: /Simpan sebagai Draf Baru/ }).click();
  await expect(page.locator('#toasts')).toContainText('Draf baru disimpan');
  expect((await drafts(page)).length).toBe(3);
  ok();
});

test('c. migrasi 9 jenis draf lama (logo dan font lora): isi identik, diulang tidak menggandakan', async ({ page }) => {
  const ok = guard(page);
  const L = Object.fromEntries(Object.keys(DOCS).map((d) => [d, JSON.stringify(old(d))]));
  await legacy(page, L);
  await page.goto(at('/draf/'));
  await expect(page.locator('.dlr')).toHaveCount(9);
  const check = async () => {
    const R = await drafts(page);
    expect(R.map((r) => r.id).sort()).toEqual(Object.keys(DOCS).map((d) => 'legacy-' + d).sort());
    for (const r of R) expect(r.state, r.doc).toEqual(old(r.doc));
    for (const d of Object.keys(DOCS)) expect(await page.evaluate((d) => localStorage.getItem('praktisin.draf.' + d), d)).toBe(L[d]);
    expect(await page.evaluate(() => localStorage.getItem('praktisin.migrasi'))).toBe('1');
  };
  await check();
  await page.reload();
  await expect(page.locator('.dlr')).toHaveCount(9);
  await openEditor(page, 'invoice');
  await expect(page.locator('#f-no')).toHaveValue('LAMA-invoice');
  await expect(page.locator('#toasts')).toContainText('Draf terakhirmu dimuat dari perangkat ini.');
  await expect(page.locator('#pgs image').first()).toHaveAttribute('href', PNG);
  expect(await page.locator('#pgs').innerHTML()).toContain('doc-lora');
  await check();
  ok();
});

test('e. hapus draf hasil migrasi lalu muat ulang: tidak muncul lagi; Urungkan mengembalikannya', async ({ page }) => {
  const ok = guard(page);
  await legacy(page, { invoice: JSON.stringify(old('invoice')), kuitansi: JSON.stringify(old('kuitansi')) });
  await page.goto(at('/draf/'));
  await expect(page.locator('.dlr')).toHaveCount(2);
  await page.getByRole('button', { name: 'Hapus Invoice LAMA-invoice' }).click();
  await expect(page.locator('.dlr')).toHaveCount(1);
  await page.locator('#toasts').getByRole('button', { name: 'Urungkan' }).click();
  await expect(page.locator('.dlr')).toHaveCount(2);
  expect(await page.evaluate(() => localStorage.getItem('praktisin.draf.invoice'))).toBe(JSON.stringify(old('invoice')));
  await page.getByRole('button', { name: 'Hapus Invoice LAMA-invoice' }).click();
  await expect(page.locator('.dlr')).toHaveCount(1);
  expect(await page.evaluate(() => localStorage.getItem('praktisin.draf.invoice'))).toBeNull();
  await page.reload();
  await expect(page.locator('.dlr')).toHaveCount(1);
  await expect(page.locator('.dlr h2')).toHaveText(['Kuitansi LAMA-kuitansi']);
  await openEditor(page, 'invoice');
  await expect(page.locator('#f-no')).not.toHaveValue('LAMA-invoice');
  ok();
});

const RUSAK: [string, string][] = [
  ['JSON tidak sah', '{"v":1,"tpl":'],
  ['data bukan objek', JSON.stringify({ ...base, tpl: 'minimal', data: 'abc' })],
  ['items bukan daftar', JSON.stringify({ ...base, tpl: 'minimal', data: { no: 'INV-X', items: 'abc' } })],
];

for (const [name, raw] of RUSAK) {
  test(`f. draf rusak (${name}): editor tetap bisa dipakai dan ada pemberitahuan`, async ({ page }) => {
    const ok = guard(page);
    await legacy(page, { invoice: raw });
    await openEditor(page, 'invoice');
    await expect(page.locator('#toasts')).toContainText('Draf terakhir rusak');
    await page.locator('#f-no').fill('INV-SETELAH-RUSAK');
    await expect(page.locator('#pgs')).toContainText('INV-SETELAH-RUSAK');
    await page.reload();
    await expect(page.locator('#form')).toBeVisible();
    // draf lama tidak dihapus otomatis; di Draf Saya tampil rusak dengan Unduh Data Mentah dan Hapus
    expect(await page.evaluate(() => localStorage.getItem('praktisin.draf.invoice'))).toBe(raw);
    await page.goto(at('/draf/'));
    const row = page.locator('.dlr.bad');
    await expect(row).toContainText('Draf ini rusak');
    await expect(row.getByRole('button', { name: /^Buka/ })).toHaveCount(0);
    const f = await download(page, () => row.getByRole('button', { name: /Unduh data mentah/ }).click());
    expect(f.buf.toString('utf8')).toBe(raw.startsWith('{"v":1,"tpl":') && raw.length < 20 ? raw : JSON.stringify(JSON.parse(raw), null, 2));
    await row.getByRole('button', { name: /^Hapus/ }).click();
    await expect(page.locator('.dlr')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('praktisin.draf.invoice'))).toBeNull();
    ok();
  });
}

test('f. tampilan tak dikenal (tpl, paper, font, show): terbuka dengan bawaan, isian utuh, pemberitahuan sekali', async ({ page }) => {
  const ok = guard(page);
  const raw = { ...old('invoice'), tpl: 'tidak-ada', paper: 'B9', font: 'comic', accent: 'merah', show: { zzz: true }, data: { ...old('invoice').data, no: 'INV-X' } };
  await legacy(page, { invoice: JSON.stringify(raw) });
  await openEditor(page, 'invoice');
  await expect(page.locator('#f-no')).toHaveValue('INV-X');
  await expect(page.locator('#toasts')).toContainText('Sebagian tampilan draf ini sudah tidak tersedia dan diganti ke bawaan.');
  await expect(page.locator('#toasts')).not.toContainText('rusak');
  await expect(page.locator('#stat')).toHaveText('Draf tersimpan');
  await expect(page.locator('#pgs')).toContainText('PT Lama');
  await expect(page.locator('#pgs image').first()).toHaveAttribute('href', PNG);
  // penggantian hanya di memori sampai pengguna menyimpan
  expect((await drafts(page))[0].state).toEqual(raw);
  await page.reload();
  await expect(page.locator('#f-no')).toHaveValue('INV-X');
  await expect(page.locator('#toasts')).toContainText('diganti ke bawaan');
  await expect(page.locator('#toasts .toast', { hasText: 'diganti ke bawaan' })).toHaveCount(1);
  await page.keyboard.press('ControlOrMeta+s');
  await expect(page.locator('#toasts')).toContainText('Draf diperbarui');
  expect((await drafts(page))[0].state).toMatchObject({ tpl: 'minimal', paper: 'A4', font: null, accent: null, show: {} });
  expect((await drafts(page))[0].state.data).toMatchObject({ no: 'INV-X', custCo: 'PT Lama', items });
  await page.goto(at('/draf/'));
  await expect(page.locator('.dlr.bad')).toHaveCount(0);
  ok();
});

test('f. halaman galat bahasa Indonesia ada sebagai pengaman terakhir', async ({ page }) => {
  // komponen galat ikut dibangun: cari teksnya di aset statis halaman editor
  await openEditor(page, 'invoice');
  const src = await page.evaluate(async () => {
    const js = [...document.querySelectorAll('script[src]')].map((s) => (s as HTMLScriptElement).src);
    const t = await Promise.all(js.map((u) => fetch(u).then((r) => r.text())));
    return t.join('\n');
  });
  expect(src).toContain('Halaman ini gagal dimuat');
  expect(src).toContain('Muat Ulang');
});

test('g. penyimpanan penuh: pesan jelas, isian tetap ada, unduhan tetap berfungsi', async ({ page }) => {
  await page.addInitScript(() => {
    IDBObjectStore.prototype.put = function () { throw new DOMException('Kuota habis', 'QuotaExceededError'); };
  });
  await openEditor(page, 'invoice');
  await page.locator('#f-no').fill('INV-GAGAL');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(page.locator('#toasts')).toContainText('Penyimpanan browser penuh, jadi draf belum tersimpan');
  await expect(page.locator('#stat')).toHaveText('Belum disimpan');
  await expect(page.locator('#f-no')).toHaveValue('INV-GAGAL');
  expect(await drafts(page)).toEqual([]);
  const f = await download(page, async () => { await page.locator('.etop').getByRole('button', { name: 'Unduh PDF' }).click(); await keepSample(page); });
  expect(f.name).toBe('Invoice INV-GAGAL.pdf');
});

test('g. IndexedDB tidak tersedia: draf lama tetap terbuka, simpan memberi pesan, unduhan tetap berfungsi', async ({ page }) => {
  await legacy(page, { invoice: JSON.stringify(old('invoice')) });
  await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }));
  await openEditor(page, 'invoice');
  await expect(page.locator('#f-no')).toHaveValue('LAMA-invoice');
  await page.locator('#f-no').fill('INV-TANPA-IDB');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(page.locator('#toasts')).toContainText('Browser ini tidak mengizinkan penyimpanan draf');
  await expect(page.locator('#f-no')).toHaveValue('INV-TANPA-IDB');
  const f = await download(page, () => page.locator('.etop').getByRole('button', { name: 'Unduh PDF' }).click());
  expect(f.name).toBe('Invoice INV-TANPA-IDB.pdf');
  await page.goto(at('/draf/'));
  await expect(page.locator('.dl-err')).toContainText('tidak bisa dibaca');
});

test('h. dua tab mengubah draf yang sama: ada pertanyaan sebelum menimpa', async ({ page, context }) => {
  const ok = guard(page);
  await openEditor(page, 'invoice');
  await page.locator('#f-no').fill('INV-H');
  await save(page, 'Draf baru disimpan');
  const p2 = await context.newPage();
  await openEditor(p2, 'invoice');
  await expect(p2.locator('#f-no')).toHaveValue('INV-H');
  await cust(p2, 'Dari tab 2');
  await save(p2, 'Draf diperbarui');
  await page.bringToFront();
  await cust(page, 'Dari tab 1');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(ask(page)).toContainText('Draf ini diubah di tab lain');
  await ask(page).getByRole('button', { name: 'Batal' }).click();
  expect((await byNo(page))['INV-H'].state.data.custCo).toBe('Dari tab 2');
  await page.keyboard.press('ControlOrMeta+s');
  await ask(page).getByRole('button', { name: 'Timpa Draf Itu' }).click();
  await expect(page.locator('#toasts')).toContainText('Draf diperbarui');
  expect((await byNo(page))['INV-H'].state.data.custCo).toBe('Dari tab 1');
  expect((await drafts(page)).length).toBe(1);
  // tab 2 kini usang: simpan sebagai draf baru tidak menimpa
  await p2.bringToFront();
  await cust(p2, 'Dari tab 2 lagi');
  await p2.keyboard.press('ControlOrMeta+s');
  await ask(p2).getByRole('button', { name: 'Simpan sebagai Draf Baru' }).click();
  await expect(p2.locator('#toasts')).toContainText('Draf baru disimpan');
  expect((await drafts(page)).map((r) => r.state.data.custCo).sort()).toEqual(['Dari tab 1', 'Dari tab 2 lagi']);
  ok();
});

/** Tunda hasil pembacaan IndexedDB (transaksi baca saja) selama ms milidetik. */
const slowReads = (page: Page, ms: number) => page.addInitScript((ms) => {
  const g = IDBObjectStore.prototype.get;
  IDBObjectStore.prototype.get = function (this: IDBObjectStore, ...a: [IDBValidKey]) {
    const r = g.apply(this, a);
    if (this.transaction.mode !== 'readonly') return r;
    let h: ((e: Event) => void) | null = null;
    Object.defineProperty(r, 'onsuccess', { configurable: true, get: () => h, set: (f) => { h = f; } });
    r.addEventListener('success', (e) => setTimeout(() => h?.call(r, e), ms));
    return r;
  };
}, ms);

test('i. pembacaan lambat: isian yang diketik di editor dan hero tidak tertimpa', async ({ page }) => {
  const ok = guard(page);
  await legacy(page, { invoice: JSON.stringify({ ...old('invoice'), data: { ...old('invoice').data, no: 'INV-LAMBAT' } }) });
  await slowReads(page, 1500);
  // tanpa mengetik: draf yang lambat tetap dimuat
  await openEditor(page, 'invoice');
  await expect(page.locator('#f-no')).toHaveValue('INV-LAMBAT', { timeout: 10_000 });
  // mengetik sebelum draf datang: isian tidak tertimpa
  await page.reload();
  await expect(page.locator('#form')).toBeVisible();
  await expect(page.locator('#f-no')).not.toHaveValue('INV-LAMBAT');
  await page.locator('#f-no').fill('DIKETIK');
  const MSG = 'Draf terakhirmu tidak dibuka agar ketikanmu aman. Draf itu ada di Draf Saya.';
  await expect(page.locator('#toasts')).toContainText(MSG, { timeout: 10_000 });
  // fokus tetap di kolom yang sedang diketik
  await expect(page.locator('#f-no')).toBeFocused();
  await page.keyboard.type('-2');
  await page.waitForTimeout(2000);
  await expect(page.locator('#f-no')).toHaveValue('DIKETIK-2');
  await expect(page.locator('#stat')).toHaveText('Belum disimpan');
  await expect(page.locator('#toasts .toast', { hasText: MSG })).toHaveCount(1);
  // tombol ke Draf Saya tetap melewati pertanyaan simpan
  await page.locator('#toasts .toast', { hasText: MSG }).getByRole('button', { name: 'Draf Saya' }).click();
  await expect(ask(page)).toContainText('Simpan draf sebelum keluar?');
  await ask(page).getByRole('button', { name: 'Lanjut Mengedit' }).click();
  await expect(page).toHaveURL(at('/buat/invoice/'));
  await expect(page.locator('#f-no')).toHaveValue('DIKETIK-2');
  // hero beranda
  await page.goto(at('/'));
  await page.locator('#hd-no').fill('HERO-KETIK');
  await expect(page.locator('#toasts')).toContainText(MSG, { timeout: 10_000 });
  await expect(page.locator('#hd-no')).toBeFocused();
  await page.waitForTimeout(2000);
  await expect(page.locator('#hd-no')).toHaveValue('HERO-KETIK');
  await page.locator('#toasts .toast', { hasText: MSG }).getByRole('button', { name: 'Draf Saya' }).click();
  await expect(page).toHaveURL(at('/draf/'));
  await expect(page.locator('.dlr h2')).toHaveText(['Invoice INV-LAMBAT']);
  ok();
});

test('j. Hapus Semua Draf mengosongkan IndexedDB dan kunci lama', async ({ page }) => {
  const ok = guard(page);
  await legacy(page, { invoice: JSON.stringify(old('invoice')), cv: JSON.stringify(old('cv')) });
  await openEditor(page, 'kuitansi');
  await page.locator('#f-no').fill('KW-J');
  await save(page, 'Draf baru disimpan');
  await page.goto(at('/privasi/'));
  await expect(page.locator('#dcount')).toContainText('3 draf');
  await page.getByRole('button', { name: 'Hapus Semua Draf' }).click();
  await ask(page).getByRole('button', { name: 'Hapus Semua Draf' }).click();
  await expect(page.locator('#dcount')).toContainText('Tidak ada draf');
  expect(await drafts(page)).toEqual([]);
  expect((await lsKeys(page)).filter((k) => /^praktisin\.(draf|aktif)\./.test(k))).toEqual([]);
  await page.reload();
  await expect(page.locator('#dcount')).toContainText('Tidak ada draf');
  ok();
});

test('k. peringatan data contoh tetap muncul untuk draf yang dibuka dari Draf Saya', async ({ page }) => {
  const ok = guard(page);
  await openEditor(page, 'kuitansi');
  await page.locator('#f-no').fill('KW-CONTOH');
  await save(page, 'Draf baru disimpan');
  await page.goto(at('/'));
  await page.goto(at('/draf/'));
  await page.getByRole('button', { name: /^Buka / }).click();
  await expect(page).toHaveURL(at('/buat/kuitansi/'));
  await expect(page.locator('#f-no')).toHaveValue('KW-CONTOH');
  await expect(page.locator('#stat')).toHaveText('Draf tersimpan');
  const f = await download(page, async () => { await page.locator('.etop').getByRole('button', { name: 'Unduh PDF' }).click(); await keepSample(page); });
  expect(f.name).toBe('Kuitansi KW-CONTOH.pdf');
  ok();
});

test('Draf Saya: buka saat ada perubahan belum disimpan bertanya dulu; Ganti Nama, Gandakan (nomor berikutnya), Ekspor', async ({ page }) => {
  const ok = guard(page);
  await openEditor(page, 'invoice');
  await page.locator('#f-no').fill('INV/2027/0007');
  await save(page, 'Draf baru disimpan');
  await page.locator('#f-no').fill('INV-BELUM');
  await page.getByRole('button', { name: 'Opsi draf lainnya' }).click();
  await page.getByRole('menuitem', { name: /Draf Saya/ }).click();
  await expect(ask(page)).toContainText('Simpan draf sebelum keluar?');
  await ask(page).getByRole('button', { name: 'Keluar Tanpa Menyimpan' }).click();
  await expect(page).toHaveURL(at('/draf/'));
  await page.getByRole('button', { name: 'Buka Invoice INV/2027/0007' }).click();
  await expect(ask(page)).toContainText('Buka draf ini?');
  await ask(page).getByRole('button', { name: 'Batal' }).click();
  await expect(page).toHaveURL(at('/draf/'));
  await page.getByRole('button', { name: 'Ganti nama Invoice INV/2027/0007' }).click();
  await page.getByRole('textbox', { name: 'Nama draf' }).fill('Tagihan Bu Sari');
  await page.getByRole('textbox', { name: 'Nama draf' }).press('Enter');
  await expect(page.locator('.dlr h2')).toHaveText(['Tagihan Bu Sari']);
  await page.getByRole('button', { name: 'Gandakan Tagihan Bu Sari' }).click();
  await expect(page.locator('.dlr h2')).toHaveText(['Tagihan Bu Sari (salinan)', 'Tagihan Bu Sari']);
  expect(Object.keys(await byNo(page)).sort()).toEqual(['INV/2027/0007', 'INV/2027/0008']);
  const f = await download(page, () => page.getByRole('button', { name: 'Ekspor Tagihan Bu Sari', exact: true }).click());
  expect(f.name).toBe('Invoice INV-2027-0007.praktisin.json');
  expect(JSON.parse(f.buf.toString()).state.data.no).toBe('INV/2027/0007');
  await page.getByRole('button', { name: 'Buka Tagihan Bu Sari (salinan)' }).click();
  await ask(page).getByRole('button', { name: 'Buka Tanpa Menyimpan' }).click();
  await expect(page).toHaveURL(at('/buat/invoice/'));
  await expect(page.locator('#f-no')).toHaveValue('INV/2027/0008');
  await expect(page.locator('#stat')).toHaveText('Draf tersimpan');
  await page.reload();
  await expect(page.locator('#f-no')).toHaveValue('INV/2027/0008');
  ok();
});

test('Kosongkan, Isi Data Contoh, dan Impor melepas id draf; Urungkan mengembalikannya', async ({ page }) => {
  await openEditor(page, 'invoice');
  await page.locator('#f-no').fill('INV-LEPAS');
  await save(page, 'Draf baru disimpan');
  const first = (await drafts(page))[0];
  await page.getByRole('button', { name: 'Atur Ulang Formulir' }).click();
  await page.getByRole('button', { name: 'Kosongkan Formulir' }).click();
  await page.locator('#toasts').getByRole('button', { name: 'Urungkan' }).click();
  await expect(page.locator('#f-no')).toHaveValue('INV-LEPAS');
  await cust(page, 'PT Urung');
  await save(page, 'Draf diperbarui');
  expect((await drafts(page)).length).toBe(1);
  await page.getByRole('button', { name: 'Atur Ulang Formulir' }).click();
  await page.getByRole('button', { name: 'Isi Data Contoh' }).click();
  await page.locator('#f-no').fill('INV-CONTOH-BARU');
  await save(page, 'Draf baru disimpan');
  const R = await byNo(page);
  expect(Object.keys(R).sort()).toEqual(['INV-CONTOH-BARU', 'INV-LEPAS']);
  expect(R['INV-LEPAS'].id).toBe(first.id);
  expect(R['INV-LEPAS'].state.data.custCo).toBe('PT Urung');
});

/** Uji: tambahan IndexedDB gagal (penuh) selama localStorage test.penuh ada; setelah test.henti tambahan berhasil, sisanya gagal. */
const failAdds = (page: Page) => page.addInitScript(() => {
  const add = IDBObjectStore.prototype.add;
  let n = 0;
  IDBObjectStore.prototype.add = function (this: IDBObjectStore, ...a: [unknown, IDBValidKey?]) {
    const stop = localStorage.getItem('test.henti');
    if (localStorage.getItem('test.penuh') || (stop && ++n > +stop)) throw new DOMException('Kuota habis', 'QuotaExceededError');
    return add.apply(this, a);
  };
});
const MIGRASI_GAGAL = 'Draf lamamu belum bisa dipindahkan, tetapi masih aman di browser ini.';

test('3. migrasi gagal: pesan sekali per sesi tab, draf lama tetap terbuka, dicoba lagi pada kunjungan berikutnya', async ({ page, context }) => {
  await legacy(page, { invoice: JSON.stringify(old('invoice')), kuitansi: JSON.stringify(old('kuitansi')) });
  await page.addInitScript(() => { if (!sessionStorage.getItem('penuh-diset')) { sessionStorage.setItem('penuh-diset', '1'); localStorage.setItem('test.penuh', '1'); } });
  await failAdds(page);
  await openEditor(page, 'invoice');
  await expect(page.locator('#toasts')).toContainText(MIGRASI_GAGAL);
  await expect(page.locator('#f-no')).toHaveValue('LAMA-invoice');
  expect(await page.evaluate(() => localStorage.getItem('praktisin.migrasi'))).toBeNull();
  expect(await drafts(page)).toEqual([]);
  // muat ulang di tab yang sama: tidak diulang
  await page.reload();
  await expect(page.locator('#f-no')).toHaveValue('LAMA-invoice');
  await page.waitForTimeout(1000);
  await expect(page.locator('#toasts')).not.toContainText(MIGRASI_GAGAL);
  // kunjungan berikutnya setelah ruang tersedia: migrasi berhasil
  await page.evaluate(() => localStorage.removeItem('test.penuh'));
  const p2 = await context.newPage();
  await p2.goto(at('/draf/'));
  await expect(p2.locator('.dlr')).toHaveCount(2);
  expect(await p2.evaluate(() => localStorage.getItem('praktisin.migrasi'))).toBe('1');
  await expect(p2.locator('#toasts')).not.toContainText(MIGRASI_GAGAL);
});

test('4. dua tab dibuka bersamaan dengan draf lama: tepat satu draf per jenis, isinya benar (IndexedDB asli)', async ({ context }) => {
  const L = Object.fromEntries(Object.keys(DOCS).map((d) => [d, JSON.stringify(old(d))]));
  await context.addInitScript((L) => {
    if (localStorage.getItem('praktisin.draf.invoice') || localStorage.getItem('praktisin.migrasi')) return;
    for (const [k, v] of Object.entries(L)) localStorage.setItem('praktisin.draf.' + k, v);
  }, L);
  const a = await context.newPage(), b = await context.newPage();
  await a.goto(at('/'));
  await Promise.all([a.goto(at('/draf/')), b.goto(at('/draf/'))]);
  await Promise.all([expect(a.locator('.dlr')).toHaveCount(9), expect(b.locator('.dlr')).toHaveCount(9)]);
  await Promise.all([a.reload(), b.goto(at('/buat/invoice/'))]);
  await expect(a.locator('.dlr')).toHaveCount(9);
  const R = await drafts(a);
  expect(R.map((r) => r.id).sort()).toEqual(Object.keys(DOCS).map((d) => 'legacy-' + d).sort());
  for (const r of R) expect(r.state, r.doc).toEqual(old(r.doc));
});

test('4. migrasi dihentikan setelah sebagian draf tersalin, lalu dimuat ulang: semua ada, tanpa ganda (IndexedDB asli)', async ({ page }) => {
  const L = Object.fromEntries(Object.keys(DOCS).map((d) => [d, JSON.stringify(old(d))]));
  await legacy(page, L);
  await page.addInitScript(() => { if (!sessionStorage.getItem('henti-diset')) { sessionStorage.setItem('henti-diset', '1'); localStorage.setItem('test.henti', '4'); } });
  await failAdds(page);
  await page.goto(at('/draf/'));
  await expect(page.locator('#toasts')).toContainText(MIGRASI_GAGAL);
  expect((await drafts(page)).length).toBe(4);
  expect(await page.evaluate(() => localStorage.getItem('praktisin.migrasi'))).toBeNull();
  await page.evaluate(() => localStorage.removeItem('test.henti'));
  await page.reload();
  await expect(page.locator('.dlr')).toHaveCount(9);
  const R = await drafts(page);
  expect(R.map((r) => r.id).sort()).toEqual(Object.keys(DOCS).map((d) => 'legacy-' + d).sort());
  for (const r of R) expect(r.state, r.doc).toEqual(old(r.doc));
  expect(await page.evaluate(() => localStorage.getItem('praktisin.migrasi'))).toBe('1');
});

for (const w of [1440, 390, 360])
  test(`l. Draf Saya: axe, tanpa gulir samping, target sentuh 44 px, tautan di subpath (${w}px)`, async ({ page }) => {
    const ok = guard(page);
    await page.setViewportSize({ width: w, height: 900 });
    const axe = async (what: string) => {
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(r.violations, what + '\n' + r.violations.map((v) => v.id + ': ' + v.nodes.map((n) => n.target.join(' ')).join(', ')).join('\n')).toEqual([]);
    };
    const noScrollX = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    // kosong
    await page.goto(at('/draf/'));
    await expect(page.getByRole('heading', { name: 'Belum ada draf' })).toBeVisible();
    await expect(page.locator('.dl-note')).toContainText('Draf hanya ada di browser ini dan bisa terhapus oleh browser atau saat data situs dibersihkan. Ekspor draf yang penting.');
    await expect(page.getByRole('link', { name: 'Pilih Dokumen' })).toHaveAttribute('href', at('/dokumen/'));
    await axe('kosong');
    await noScrollX();
    // berisi, termasuk draf rusak dan nama panjang
    await page.evaluate(([a, b]) => {
      localStorage.setItem('praktisin.draf.invoice', a);
      localStorage.setItem('praktisin.draf.kuitansi', b);
    }, [JSON.stringify({ ...old('invoice'), data: { ...old('invoice').data, no: 'INV/2027/SANGAT-PANJANG-SEKALI-0001', custCo: 'Perseroan Terbatas Nama Pelanggan Yang Sangat Panjang Sekali' } }), '{rusak']);
    await page.reload();
    await expect(page.locator('.dlr')).toHaveCount(2);
    await axe('berisi');
    await noScrollX();
    for (const b of await page.locator('.dl button, .dl a').all()) {
      const box = (await b.boundingBox())!;
      expect(box.height, await b.textContent() || '').toBeGreaterThanOrEqual(44);
      expect(box.x + box.width).toBeLessThanOrEqual(w);
      // teks tombol tidak meluap keluar dari tombolnya
      expect(await b.evaluate((e) => e.scrollWidth - e.clientWidth), await b.textContent() || '').toBeLessThanOrEqual(0);
    }
    await page.getByRole('button', { name: /Ganti nama/ }).click();
    await axe('ganti nama');
    await noScrollX();
    // halaman tidak diindeks dan tidak ada di sitemap; tautan navbar dan menu draf ikut subpath
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
    expect(await (await page.request.get(at('/sitemap.xml'))).text()).not.toContain('/draf/');
    if (w > 1020) await expect(page.locator('#nav nav').getByRole('link', { name: 'Draf Saya' })).toHaveAttribute('href', at('/draf/'));
    else {
      await page.getByRole('button', { name: 'Buka menu' }).click();
      await expect(page.locator('#dnav').getByRole('link', { name: 'Draf Saya' })).toHaveAttribute('href', at('/draf/'));
      await page.keyboard.press('Escape');
    }
    await page.getByRole('button', { name: /^Buka Invoice/ }).click();
    await expect(page).toHaveURL(at('/buat/invoice/'));
    await expect(page.locator('#f-no')).toHaveValue('INV/2027/SANGAT-PANJANG-SEKALI-0001');
    ok();
  });
