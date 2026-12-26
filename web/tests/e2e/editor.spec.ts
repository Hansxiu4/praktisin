import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { at, guard, keepSample, openEditor, pagesCount, png, savedDrafts, SLUGS } from './helpers';

/* data tersalin yang belum disimpan memicu peringatan beforeunload; terima agar navigasi uji berlanjut */
test.beforeEach(({ page }) => { page.on('dialog', (d) => void d.accept()); });

const download = async (page: Page, trigger: () => Promise<void>) => {
  const [dl] = await Promise.all([page.waitForEvent('download'), trigger()]);
  const path = await dl.path();
  const buf = readFileSync(path!);
  return { name: dl.suggestedFilename(), buf };
};

test('alur editor: kosongkan, validasi inline, Lanjut, isi, ringkasan', async ({ page }) => {
  const ok = guard(page);
  await openEditor(page, 'invoice');
  await expect(page.locator('#stat')).toHaveText('Data contoh');
  await page.getByRole('button', { name: 'Kosongkan' }).click();
  await expect(page.locator('#toasts')).toContainText('Formulir dikosongkan.');
  await expect(page.locator('#f-no')).toHaveValue('INV-0001');
  await expect(page.locator('#stat')).toHaveText('Belum disimpan');

  // Lanjut dengan kolom wajib kosong menampilkan pesan dan tidak pindah bagian
  await page.locator('#f-no').fill('');
  await page.getByRole('button', { name: /Lanjut: Informasi bisnis/ }).click();
  await expect(page.locator('#f-no-e')).toContainText('Nomor invoice belum diisi.');
  await expect(page.locator('#f-no')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#f-no')).toBeFocused();
  await expect(page.locator('#sh-info')).toContainText('Perlu diperbaiki');
  await page.locator('#f-no').fill('INV-0100');
  await expect(page.locator('#f-no-e')).toBeEmpty();

  // Jatuh tempo sebelum tanggal invoice
  await page.locator('#f-date').fill('2027-01-15');
  await page.locator('#f-due').fill('2020-01-01');
  await page.locator('#f-due').blur();
  await expect(page.locator('#f-due-e')).toContainText('Jatuh tempo harus sama dengan atau setelah tanggal invoice.');
  await page.locator('#f-due').fill('2099-01-01');
  await page.locator('#f-due').blur();
  await expect(page.locator('#f-due-e')).toBeEmpty();

  await page.getByRole('button', { name: /Lanjut: Informasi bisnis/ }).click();
  await expect(page.locator('#sh-biz')).toBeFocused();
  await expect(page.locator('#sh-biz')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#sh-info')).toHaveAttribute('aria-expanded', 'false');
  await page.locator('#f-biz').fill('Toko Uji Coba');
  // email tidak valid
  // isian opsional tampil sebagai tombol tambah
  await page.locator('#sb-biz').getByRole('button', { name: 'Alamat email' }).click();
  await expect(page.locator('#f-bizEmail')).toBeFocused();
  await page.locator('#f-bizEmail').fill('salah');
  await page.locator('#f-bizEmail').blur();
  await expect(page.locator('#f-bizEmail-e')).toContainText('Format email belum benar');
  await page.locator('#f-bizEmail').fill('halo@toko.example');
  await page.locator('#f-bizEmail').blur();
  await expect(page.locator('#f-bizEmail-e')).toBeEmpty();
  await expect(page.locator('#pgs')).toContainText('Toko Uji Coba');
  await expect(page.locator('#etitle')).toContainText('INV-0100');
  ok();
});

/* Klik bisa mendarat di antara commit render lain dan efek pasifnya. Render lain itu dipicu di sini lewat timer 600 ms
   DocumentEditor (batas menunggu draf), lalu Tambah Item diklik setelah k pesan antrean, sehingga setiap celah teruji. */
test('Tambah Item memindahkan fokus walau render lain baru saja selesai', async ({ page }) => {
  const ok = guard(page);
  await page.addInitScript(() => {
    const w = window as unknown as { __late: (() => void)[] };
    w.__late = [];
    const st = window.setTimeout;
    window.setTimeout = ((f: () => void, n?: number, ...a: []) => (n === 600 ? w.__late.push(f) : st(f, n, ...a))) as typeof window.setTimeout;
  });
  for (let k = 0; k < 6; k++) {
    await openEditor(page, 'invoice');
    await page.locator('#sh-items').click();
    await expect(page.locator('#l-items .it')).toHaveCount(3);
    const fired = await page.evaluate(async (k) => {
      const tick = () => new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
      const L = (window as unknown as { __late: (() => void)[] }).__late;
      L.forEach((f) => f());
      for (let i = 0; i < k; i++) await tick();
      const add = document.getElementById('add-items')!;
      add.focus();
      add.click();
      return L.length;
    }, k);
    expect(fired, 'timer 600 ms DocumentEditor').toBeGreaterThan(0);
    await expect(page.locator('#l-items .it')).toHaveCount(4);
    await expect(page.locator('#f-items-3-name'), `celah ${k}`).toBeFocused();
  }
  // hapus lalu langsung tambah sebelum render: fokus ke baris yang benar-benar ada
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('#l-items .it .del')!.click();
    document.getElementById('add-items')!.click();
  });
  await expect(page.locator('#l-items .it')).toHaveCount(4);
  await expect(page.locator('#f-items-3-name')).toBeFocused();
  ok();
});

/* Celah yang sama untuk tombol di ringkasan biaya: kolomnya baru ada setelah render akibat klik itu selesai. */
for (const [label, target] of [['Diskon', '#f-disc'], ['Pajak', '#f-tax'], ['Biaya Tambahan', '#f-fee']] as const)
  test(`${label} memindahkan fokus walau render lain baru saja selesai`, async ({ page }) => {
    const ok = guard(page);
    await page.addInitScript(() => {
      const w = window as unknown as { __late: (() => void)[] };
      w.__late = [];
      const st = window.setTimeout;
      window.setTimeout = ((f: () => void, n?: number, ...a: []) => (n === 600 ? w.__late.push(f) : st(f, n, ...a))) as typeof window.setTimeout;
    });
    for (let k = 0; k < 6; k++) {
      await openEditor(page, 'invoice');
      await page.locator('#sh-items').click();
      await expect(page.locator('#sum .chip').filter({ hasText: label })).toBeVisible();
      await expect(page.locator(target)).toHaveCount(0);
      const fired = await page.evaluate(async ([k, label]) => {
        const tick = () => new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
        const L = (window as unknown as { __late: (() => void)[] }).__late;
        L.forEach((f) => f());
        for (let i = 0; i < k; i++) await tick();
        const chip = [...document.querySelectorAll<HTMLElement>('#sum .chip')].find((b) => b.textContent!.trim() === label)!;
        chip.focus();
        chip.click();
        return L.length;
      }, [k, label] as const);
      expect(fired, 'timer 600 ms DocumentEditor').toBeGreaterThan(0);
      await expect(page.locator(target), `celah ${k}`).toBeFocused();
    }
    ok();
  });

test('item dinamis: tambah, hapus dengan Urungkan, urutkan, diskon, pajak, biaya', async ({ page }) => {
  const ok = guard(page);
  await openEditor(page, 'invoice');
  await page.locator('#sh-items').click();
  const items = page.locator('#l-items .it');
  await expect(items).toHaveCount(3);
  await page.locator('#add-items').click();
  await expect(items).toHaveCount(4);
  await expect(page.locator('#f-items-3-name')).toBeFocused();
  await page.locator('#f-items-3-name').fill('Konsultasi');
  await page.locator('#f-items-3-price').fill('1000000');
  await expect(page.locator('#f-items-3-price')).toHaveValue('1.000.000');
  await expect(page.locator('#tots .big')).toContainText('Rp3.500.000');
  await expect(page.locator('#pgs')).toContainText('Konsultasi');

  // pindah ke atas
  await page.getByRole('button', { name: 'Pindahkan Item 4 ke atas' }).click();
  await expect(page.locator('#f-items-2-name')).toHaveValue('Konsultasi');

  // hapus lalu urungkan
  await page.getByRole('button', { name: 'Hapus Item 3' }).click();
  await expect(items).toHaveCount(3);
  await expect(page.locator('#tots .big')).toContainText('Rp2.500.000');
  await page.locator('#toasts').getByRole('button', { name: 'Urungkan' }).click();
  await expect(items).toHaveCount(4);
  await expect(page.locator('#f-items-2-name')).toHaveValue('Konsultasi');
  await page.getByRole('button', { name: 'Hapus Item 3' }).click();

  // subtotal 2.500.000, diskon 12,5%, pajak 11%, biaya 20.000 -> Rp2.448.125
  await page.locator('#sum').getByRole('button', { name: 'Diskon' }).click();
  await expect(page.locator('#f-disc')).toBeFocused();
  await page.locator('#f-disc').fill('12,5');
  await page.locator('#sum').getByRole('button', { name: 'Pajak' }).click();
  await expect(page.locator('#f-tax')).toBeFocused();
  await page.locator('#f-tax').fill('11');
  await page.locator('#sum').getByRole('button', { name: 'Biaya Tambahan' }).click();
  await page.locator('#f-fee').fill('20000');
  await page.locator('#f-feeName').fill('Ongkos kirim');
  await expect(page.locator('#tots .big')).toHaveText('TotalRp2.448.125');
  await expect(page.locator('#pgs')).toContainText('Rp2.448.125');
  await expect(page.locator('#pgs')).toContainText('Ongkos kirim');

  // diskon persen > 100 ditolak, nominal > subtotal ditolak
  await page.locator('#f-disc').fill('150');
  await page.locator('#f-disc').blur();
  await expect(page.locator('#f-disc-e')).toContainText('Diskon persen maksimal 100.');
  await page.getByRole('button', { name: 'Nominal' }).click();
  await expect(page.locator('#f-disc')).toHaveValue('');
  await page.locator('#f-disc').fill('9000000');
  await page.locator('#f-disc').blur();
  await expect(page.locator('#f-disc-e')).toContainText('Diskon tidak boleh melebihi subtotal.');
  await page.locator('#f-disc').fill('100000');
  await page.locator('#f-disc').blur();
  await expect(page.locator('#f-disc-e')).toBeEmpty();
  ok();
});

test('kustomisasi: template, warna, font, kertas, bagian; zoom dan layar penuh', async ({ page }) => {
  const ok = guard(page);
  await openEditor(page, 'invoice');
  await page.locator('#sh-look').click();
  const look = page.locator('#sb-look');
  await look.getByRole('button', { name: 'Corporate' }).click();
  await expect(page.locator('#tname')).toHaveText('Corporate');
  await expect(page.locator('#sh-look')).toContainText('Template Corporate');
  await look.getByRole('button', { name: 'Marun' }).click();
  await expect(look.getByRole('button', { name: 'Marun' })).toHaveAttribute('aria-pressed', 'true');
  expect((await page.locator('#pgs').innerHTML()).toUpperCase()).toContain('#9F1239');
  await look.getByRole('button', { name: 'Praktisin Serif' }).click();
  await expect(look.getByRole('button', { name: 'Praktisin Serif' })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.locator('#pgs').innerHTML()).toContain('doc-lora');
  await page.locator('#f-paper').selectOption('F4');
  await page.locator('#f-lsize').fill('60');
  const show = look.locator('input[type=checkbox]').first();
  await show.uncheck();
  await expect(page.locator('#stat')).toHaveText('Belum disimpan');

  // popover template
  await page.locator('#tpop-b').click();
  await expect(page.locator('#tpop')).toBeVisible();
  await page.locator('#tpop').getByRole('button', { name: 'Minimal' }).click();
  await expect(page.locator('#tname')).toHaveText('Minimal');
  await page.keyboard.press('Escape');
  await expect(page.locator('#tpop')).toBeHidden();

  // zoom
  const z = page.locator('#zv');
  const z0 = await z.textContent();
  await page.getByRole('button', { name: 'Perbesar' }).click();
  await expect(z).not.toHaveText(z0!);
  await page.getByRole('button', { name: 'Perkecil' }).click();
  await page.getByRole('button', { name: 'Paskan ke layar' }).click();
  await page.getByRole('button', { name: 'Pratinjau layar penuh' }).click();
  await expect(page.locator('#dfull')).toBeVisible();
  await expect(page.locator('#dfull .sheet').first()).toBeVisible();
  await page.getByRole('button', { name: 'Tutup layar penuh' }).click();
  await expect(page.locator('#dfull')).toBeHidden();
  ok();
});

test('unggah logo: tipe dan ukuran diperiksa, diproses lokal', async ({ page }) => {
  await openEditor(page, 'invoice');
  await page.locator('#sh-biz').click();
  const input = page.locator('#f-logo');
  await input.setInputFiles({ name: 'a.gif', mimeType: 'image/gif', buffer: Buffer.from('GIF89a') });
  await expect(page.locator('[data-f=logo] .ers')).toContainText('Format belum didukung');
  await input.setInputFiles({ name: 'besar.png', mimeType: 'image/png', buffer: Buffer.alloc(5_000_001) });
  await expect(page.locator('[data-f=logo] .ers')).toContainText('melebihi 5 MB');
  await input.setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: png() });
  await expect(page.locator('[data-f=logo] .ers')).toBeEmpty();
  await expect(page.locator('[data-f=logo] .pv img')).toHaveAttribute('src', /^data:image\/png/);
  await expect(page.locator('#pgs image').first()).toHaveAttribute('href', /^data:image\/png/);
  await page.locator('[data-f=logo]').getByRole('button', { name: 'Hapus' }).click();
  await expect(page.locator('[data-f=logo] .pv img')).toHaveCount(0);
});

test('draf: simpan, muat ulang, peringatan keluar, hapus semua draf', async ({ page }) => {
  await openEditor(page, 'kuitansi');
  await page.locator('#f-no').fill('KW-DRAF-01');
  await expect(page.locator('#stat')).toHaveText('Belum disimpan');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(page.locator('#stat')).toHaveText('Draf tersimpan');
  const saved = await savedDrafts(page);
  expect(saved.map((r) => [r.doc, r.state.data.no])).toEqual([['kuitansi', 'KW-DRAF-01']]);
  await page.reload();
  await expect(page.locator('#f-no')).toHaveValue('KW-DRAF-01');
  await expect(page.locator('#toasts')).toContainText('Draf terakhirmu dimuat dari perangkat ini.');
  await expect(page.locator('#stat')).toHaveText('Draf tersimpan');

  // perubahan belum disimpan -> dialog saat meninggalkan editor
  await page.locator('#f-no').fill('KW-DRAF-02');
  await page.getByRole('link', { name: 'Kembali ke semua dokumen' }).click();
  await expect(page.locator('#dask')).toContainText('Simpan draf sebelum keluar?');
  await page.getByRole('button', { name: 'Lanjut Mengedit' }).click();
  await expect(page).toHaveURL(at('/buat/kuitansi/'));
  await page.getByRole('link', { name: 'Kembali ke semua dokumen' }).click();
  await page.getByRole('button', { name: 'Simpan dan Keluar' }).click();
  // nomor dokumen berubah: draf yang sama diperbarui atas pilihan pengguna (bukan tertimpa diam-diam)
  await page.locator('#dask').getByRole('button', { name: 'Perbarui Draf Ini' }).click();
  await expect(page).toHaveURL(at('/dokumen/'));
  expect((await savedDrafts(page)).map((r) => [r.doc, r.state.data.no])).toEqual([['kuitansi', 'KW-DRAF-02']]);

  await page.goto(at('/privasi/'));
  await expect(page.locator('#dcount')).toContainText('1 draf');
  await page.getByRole('button', { name: 'Hapus Semua Draf' }).click();
  await page.locator('#dask').getByRole('button', { name: 'Hapus Semua Draf' }).click();
  await expect(page.locator('#dcount')).toContainText('Tidak ada draf');
  expect(await savedDrafts(page)).toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('praktisin.draf.')).length)).toBe(0);
});

test('atur ulang: isi data contoh dan Urungkan', async ({ page }) => {
  await openEditor(page, 'invoice');
  await page.locator('#f-no').fill('INV-UBAH');
  await page.getByRole('button', { name: 'Atur Ulang Formulir' }).click();
  await page.getByRole('button', { name: 'Kosongkan Formulir' }).click();
  await expect(page.locator('#f-no')).toHaveValue('INV-0001');
  await page.locator('#toasts').getByRole('button', { name: 'Urungkan' }).click();
  await expect(page.locator('#f-no')).toHaveValue('INV-UBAH');
  await page.getByRole('button', { name: 'Atur Ulang Formulir' }).click();
  await page.getByRole('button', { name: 'Isi Data Contoh' }).click();
  await expect(page.locator('#f-no')).toHaveValue('INV-0012');
});

test('unduh PDF dengan formulir tidak lengkap menampilkan kesalahan, bukan dialog sukses', async ({ page }) => {
  await openEditor(page, 'invoice');
  await page.getByRole('button', { name: 'Kosongkan' }).click();
  await page.locator('.etop').getByRole('button', { name: 'Unduh PDF' }).click();
  await expect(page.locator('#toasts')).toContainText('perlu diperbaiki');
  await expect(page.locator('#ddone')).toHaveCount(0);
  await expect(page.locator('#form [aria-invalid=true]').first()).toBeFocused();
});

/** Yang disebut peringatan data contoh di dialog sukses, sesuai dokumennya. */
const PENERIMA: Record<string, string> = { cv: 'perekrut', 'surat-lamaran-kerja': 'perekrut', sertifikat: 'penerimanya', 'surat-resmi': 'penerimanya' };
for (const slug of SLUGS)
  test(`unduh PDF: ${slug}`, async ({ page }) => {
    const ok = guard(page);
    await openEditor(page, slug);
    const { name, buf } = await download(page, async () => { await page.locator('.etop').getByRole('button', { name: 'Unduh PDF' }).click(); await keepSample(page); });
    expect(name).toMatch(/\.pdf$/);
    expect(buf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(buf.length).toBeGreaterThan(5000);
    const pages = (buf.toString('latin1').match(/\/Type \/Page\b/g) || []).length;
    expect(pages).toBe(await pagesCount(page));
    const dlg = page.locator('#ddone');
    await expect(dlg).toContainText('Dokumen berhasil dibuat!');
    await expect(dlg).toContainText(`Dokumen ini masih memuat data contoh. Jangan dikirim ke ${PENERIMA[slug] ?? 'pelanggan'}.`);
    await expect(dlg).toContainText(name);
    const kb = Math.max(1, Math.round(buf.length / 1024));
    await expect(dlg).toContainText(buf.length < 1e6 ? `${kb} KB` : 'MB');
    const again = await download(page, () => dlg.getByRole('button', { name: 'Unduh Ulang' }).click());
    expect(again.buf.equals(buf)).toBe(true);
    ok();
  });

test('dialog sukses: dokumen terkait membawa data yang cocok, Buat Dokumen Baru menaikkan nomor', async ({ page }) => {
  await openEditor(page, 'invoice');
  await page.locator('#f-no').fill('INV-0041');
  await page.locator('#sh-cust').click();
  await page.locator('#f-custCo').fill('PT Pelanggan Uji');
  await download(page, async () => { await page.locator('.etop').getByRole('button', { name: 'Unduh PDF' }).click(); await keepSample(page); });
  await page.locator('#ddone').getByRole('button', { name: 'Buat Kuitansi' }).click();
  await expect(page).toHaveURL(at('/buat/kuitansi/'));
  await expect(page.locator('#toasts')).toContainText('Data yang cocok sudah disalin');
  await expect(page.locator('#f-custCo')).toHaveValue('PT Pelanggan Uji');
  await expect(page.locator('#f-for')).toHaveValue('Pembayaran invoice INV-0041');

  // dari formulir kosong (bukan data contoh): identitas bisnis tetap, nomor naik
  await openEditor(page, 'invoice');
  await page.getByRole('button', { name: 'Kosongkan' }).click();
  await page.locator('#f-no').fill('INV-0041');
  await page.locator('#sh-biz').click();
  await page.locator('#f-biz').fill('Toko Tetap');
  await page.locator('#sh-cust').click();
  await page.locator('#f-custCo').fill('PT Uji');
  await page.locator('#sh-items').click();
  await page.locator('#f-items-0-name').fill('Jasa');
  await page.locator('#f-items-0-price').fill('50000');
  await download(page, () => page.locator('.etop').getByRole('button', { name: 'Unduh PDF' }).click());
  await page.locator('#ddone').getByRole('button', { name: 'Buat Dokumen Baru' }).click();
  await expect(page.locator('#f-biz')).toHaveValue('Toko Tetap');
  await expect(page.locator('#f-items-0-name')).toHaveValue('');
  await expect(page.locator('#f-no')).toHaveValue('INV-0042');
  await expect(page.locator('#toasts')).toContainText('Dokumen baru siap diisi.');
});

test('invoice 42 item: beberapa halaman, tidak terpotong, PDF sama jumlah halamannya', async ({ page }) => {
  await page.goto(at('/'));
  await page.evaluate(() => {
    const items = Array.from({ length: 42 }, (_, i) => ({ name: `Barang nomor ${i + 1}`, desc: i % 3 ? '' : 'Keterangan panjang untuk barang ini agar baris membungkus ke baris berikutnya dengan rapi', qty: (i % 4) + 1, unit: 'pcs', price: 15000 * (i + 1) }));
    localStorage.setItem('praktisin.draf.invoice', JSON.stringify({ v: 1, tpl: 'minimal', accent: null, font: null, logoSize: 44, paper: 'A4', show: {}, sample: false, data: { no: 'INV-0042', date: '2027-01-15', due: '2027-01-29', biz: 'Toko Uji', custCo: 'PT Uji', items, cur: 'IDR' } }));
  });
  await openEditor(page, 'invoice');
  const n = await pagesCount(page);
  expect(n).toBeGreaterThan(1);
  const text = await page.locator('#pgs').innerText();
  for (let i = 1; i <= 42; i++) expect(text, `item ${i}`).toMatch(new RegExp(`Barang nomor ${i}(?!\\d)`));
  await expect(page.locator('#pcount')).toHaveText(`${n} halaman`);
  const { buf } = await download(page, () => page.locator('.etop').getByRole('button', { name: 'Unduh PDF' }).click());
  expect((buf.toString('latin1').match(/\/Type \/Page\b/g) || []).length).toBe(n);
});

test('pratinjau langsung dan posisi kursor saat mengetik angka di tengah', async ({ page }) => {
  const ok = guard(page);
  await openEditor(page, 'invoice');
  await page.locator('#sh-items').click();
  const price = page.locator('#f-items-0-price');
  await price.fill('1500000');
  await expect(price).toHaveValue('1.500.000');
  // kursor setelah "1.5", ketik 2 -> 15.200.000 dan kursor tetap tepat setelah angka yang diketik
  await price.evaluate((el: HTMLInputElement) => el.setSelectionRange(3, 3));
  await page.keyboard.type('2');
  await expect(price).toHaveValue('15.200.000');
  expect(await price.evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(4);
  await page.keyboard.type('9');
  await expect(price).toHaveValue('152.900.000');
  expect(await price.evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(5);
  // pratinjau ikut berubah tanpa tombol apa pun
  await expect(page.locator('#pgs')).toContainText('152.900.000');
  await page.locator('#sh-cust').click();
  await page.locator('#f-custCo').fill('PT Pratinjau Langsung');
  await expect(page.locator('#pgs')).toContainText('PT Pratinjau Langsung');
  await expect(page.locator('#stat')).toHaveText('Belum disimpan');
  ok();
});
