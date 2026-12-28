import { expect, test, type APIRequestContext } from '@playwright/test';
import { at, BASE, guard, PAGES, SITE, SLUGS, TOOL_PAGES } from './helpers';

test('semua tautan internal bisa dibuka', async ({ page, request }) => {
  const ok = guard(page);
  const seen = new Set<string>();
  const todo = [...PAGES, ...TOOL_PAGES, ...SLUGS.map((s) => `/buat/${s}/`)];
  for (const p of todo) {
    await page.goto(at(p));
    const hrefs = await page.locator('a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')!));
    hrefs.forEach((h) => seen.add(h.split('#')[0]));
  }
  for (const h of seen) {
    if (BASE) expect(h.startsWith(BASE + '/'), `tautan di luar ${BASE}: ${h}`).toBe(true);
    const r = await request.get(h);
    expect(r.status(), h).toBe(200);
  }
  for (const f of ['/sitemap.xml', '/robots.txt', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/og.png']) expect((await request.get(at(f))).status(), f).toBe(200);
  expect(seen.size).toBeGreaterThan(15);
  ok();
});

test('alamat situs di sitemap, robots, dan canonical sesuai NEXT_PUBLIC_SITE_URL', async ({ page, request }) => {
  const map = await (await request.get(at('/sitemap.xml'))).text();
  const locs = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(locs.length).toBeGreaterThan(SLUGS.length);
  for (const l of locs) expect(l.startsWith(SITE + '/'), l).toBe(true);
  expect(await (await request.get(at('/robots.txt'))).text()).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  await page.goto(at('/buat/invoice/'));
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}/buat/invoice/`);
});

test('halaman 404', async ({ page }) => {
  const r = await page.goto(at('/tidak-ada/'));
  expect(r?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Halaman tidak ditemukan' })).toBeVisible();
});

const SEMUA = [...PAGES, ...TOOL_PAGES, ...SLUGS.map((s) => `/buat/${s}/`)];
/** Judul dan deskripsi dari server, tanpa membuka halamannya di browser. */
const kepala = async (request: APIRequestContext, p: string) => {
  const h = await (await request.get(at(p))).text();
  return [h.match(/<title>([^<]+)<\/title>/)![1], h.match(/<meta name="description" content="([^"]+)"/)![1]];
};

test('judul dan deskripsi unik di semua halaman', async ({ request }) => {
  const L = await Promise.all(SEMUA.map((p) => kepala(request, p)));
  for (const i of [0, 1]) expect(L.map((x) => x[i]).filter((x, n, A) => A.indexOf(x) !== n)).toEqual([]);
  expect(L).toHaveLength(SEMUA.length);
});

/* Satu uji per halaman. Judul dan deskripsi yang tampil harus sama dengan yang sudah terbukti unik di atas. */
for (const p of SEMUA)
  test(`metadata ${p}: judul, deskripsi, canonical, dan gambar pratinjau`, async ({ page, request }) => {
    const [judul, desc] = await kepala(request, p);
    await page.goto(at(p));
    const teks = (s: string) => page.evaluate((x) => new DOMParser().parseFromString(x, 'text/html').documentElement.textContent, s);
    expect(await page.title()).toBe(await teks(judul));
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', (await teks(desc))!);
    await expect(page.locator('meta[property="og:title"]')).toHaveCount(1);
    await expect(page.locator('link[rel=canonical]')).toHaveCount(1);
    // Gambar pratinjau tautan di setiap halaman: berkas .png di bawah subpath, berukuran 1200 x 630.
    for (const sel of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
      const u = new URL((await page.locator(sel).getAttribute('content'))!);
      expect(u.pathname, sel).toBe(at('/og.png'));
    }
    await expect(page.locator('meta[property="og:image:type"]')).toHaveAttribute('content', 'image/png');
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '630');
    await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute('content', 'Praktisin');
  });

test('gambar pratinjau tautan: PNG 1200 x 630', async ({ request }) => {
  const img = await request.get(at('/og.png'));
  expect(img.status()).toBe(200);
  expect(img.headers()['content-type']).toBe('image/png');
  const b = await img.body();
  expect([b.readUInt32BE(16), b.readUInt32BE(20)]).toEqual([1200, 630]);
});

test('data terstruktur FAQ sama dengan isi halaman', async ({ page }) => {
  await page.goto(at('/'));
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  const faq = ld.find((x: { '@type': string }) => x['@type'] === 'FAQPage');
  const qs = await page.locator('#acc h3 button').allTextContents();
  expect(faq.mainEntity.map((q: { name: string }) => q.name)).toEqual(qs.map((s) => s.trim()));
  const as = await page.locator('#acc .an p').allTextContents();
  expect(faq.mainEntity.map((q: { acceptedAnswer: { text: string } }) => q.acceptedAnswer.text)).toEqual(as);
});

test('pencarian: saran, sinonim, dan navigasi keyboard', async ({ page }) => {
  const ok = guard(page);
  await page.goto(at('/'));
  const q = page.locator('#q-home');
  await q.fill('kwitansi');
  const opts = page.locator('#q-home-l [role=option]');
  await expect(opts.first()).toContainText('Kuitansi');
  await q.fill('loker');
  await expect(opts.first()).toContainText('Surat Lamaran');
  await q.fill('struk');
  await expect(opts.first()).toContainText('Nota');
  await q.press('ArrowDown');
  await q.press('ArrowUp');
  await expect(q).toHaveAttribute('aria-activedescendant', 'q-home-o0');
  await q.press('Enter');
  await expect(page).toHaveURL(at('/buat/nota-penjualan/'));
  await expect(page.locator('h1')).toHaveText('Buat Nota Penjualan');
  await page.goto(at('/'));
  await q.fill('zzzz tidak ada');
  await expect(page.getByText('belum tersedia', { exact: false }).first()).toBeVisible();
  await q.press('Escape');
  await page.locator('#quick').getByRole('button', { name: 'Kuitansi', exact: true }).click();
  await expect(q).toHaveValue('Kuitansi');
  ok();
});

test('direktori: filter kategori dan pencarian', async ({ page }) => {
  await page.goto(at('/dokumen/'));
  const cards = page.locator('#dgrid .dc');
  await expect(cards).toHaveCount(9);
  await page.getByRole('button', { name: 'Pekerjaan', exact: true }).click();
  await expect(page).toHaveURL(at('/dokumen/pekerjaan/'));
  const n = await cards.count();
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThan(9);
  await expect(page.locator('#dres')).toContainText(`${n} dokumen`);
  await page.locator('#q-dir').fill('xyz123');
  await expect(page.locator('.empty')).toBeVisible();
  await page.getByRole('button', { name: 'Atur Ulang Filter' }).click();
  await expect(cards).toHaveCount(9);
  await page.goto(at('/dokumen/bisnis/'));
  await expect(page.getByRole('button', { name: 'Bisnis', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('galeri: filter dokumen, gaya, dan warna', async ({ page }) => {
  await page.goto(at('/template/'));
  const cards = page.locator('#ggrid .tc');
  await expect(cards).toHaveCount(28);
  await page.locator('#g-doc').selectOption('invoice');
  const inv = await cards.count();
  expect(inv).toBeGreaterThan(1);
  await page.locator('#g-st').selectOption('minimal');
  await expect(cards).toHaveCount(1);
  await page.locator('#g-st').selectOption('');
  await page.locator('#g-doc').selectOption('');
  await page.getByRole('group', { name: 'Filter warna' }).getByRole('button', { name: 'Toska' }).click();
  const teal = await cards.count();
  expect(teal).toBeGreaterThan(0);
  expect(teal).toBeLessThan(28);
  await page.getByRole('button', { name: 'Atur Ulang Filter' }).click();
  await expect(cards).toHaveCount(28);
});

test('galeri: Gunakan Template membuka editor dengan template terpilih tanpa menghapus data', async ({ page }) => {
  await page.goto(at('/buat/invoice/'));
  await page.locator('#f-no').fill('INV-7777');
  await page.getByRole('link', { name: 'Kembali ke semua dokumen' }).click();
  await page.getByRole('button', { name: 'Keluar Tanpa Menyimpan' }).click();
  await expect(page).toHaveURL(at('/dokumen/'));
  await page.getByRole('link', { name: 'Template', exact: true }).first().click();
  await page.locator('#g-doc').selectOption('invoice');
  const card = page.locator('#ggrid .tc').filter({ hasText: 'Corporate' });
  await card.getByRole('button', { name: 'Pratinjau' }).last().click();
  await expect(page.locator('#dprev')).toBeVisible();
  await page.locator('#dprev').getByRole('button', { name: 'Gunakan Template' }).click();
  await expect(page).toHaveURL(at('/buat/invoice/'));
  await expect(page.locator('#f-no')).toHaveValue('INV-7777');
  await expect(page.locator('#tname')).toHaveText('Corporate');
  await expect(page.locator('#toasts')).toContainText('Template Corporate dipilih.');
});

test('hero memakai data invoice yang sama dengan editor', async ({ page }) => {
  const ok = guard(page);
  await page.goto(at('/'));
  await page.locator('#hd-no').fill('INV-HERO-1');
  await page.locator('#hd-cu').fill('CV Sinar Jaya');
  // kursor di tengah teks tetap di tempatnya saat mengetik (input terkontrol dari store)
  await page.locator('#hd-cu').evaluate((el: HTMLInputElement) => el.setSelectionRange(3, 3));
  await page.keyboard.type('XY');
  await expect(page.locator('#hd-cu')).toHaveValue('CV XYSinar Jaya');
  expect(await page.locator('#hd-cu').evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(5);
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await expect(page.locator('#hd-cu')).toHaveValue('CV Sinar Jaya');
  const total = page.locator('#hd-t');
  const before = await total.textContent();
  await page.getByRole('button', { name: /Tambah jumlah Desain Identitas Brand/ }).click();
  await expect(total).not.toHaveText(before!);
  await expect(page.locator('#hd-p')).toContainText('INV-HERO-1');
  await page.getByRole('link', { name: 'Buka di editor lengkap' }).click();
  await expect(page.locator('#f-no')).toHaveValue('INV-HERO-1');
  await expect(page.locator('#f-custCo')).toHaveValue('CV Sinar Jaya');
  await expect(page.locator('#stat')).toHaveText('Belum disimpan');
  ok();
});
