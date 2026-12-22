# Praktisin

Generator dokumen (invoice, kuitansi, CV, surat, sertifikat, ...) berbahasa Indonesia. Semua diproses di
browser; tidak ada backend. Bahasa UI, komentar kode, dan pesan commit: Indonesia.

## Struktur

- `index.html`, `css/`, `js/`, `fonts/`, `vendor/`: prototipe awal (HTML/CSS/JS). Hanya acuan; jangan diubah.
  `web/tests/unit/prototype.ts` memuatnya untuk uji kesetaraan.
- `web/`: aplikasi Next.js 16 (App Router, `output: 'export'`), React 19, TypeScript, React Hook Form, Tailwind 4, jsPDF.
  Baca `web/AGENTS.md`: versi Next.js ini berbeda; dokumentasinya ada di `web/node_modules/next/dist/docs/`.

## Arsitektur `web/src`

- `lib/engine/`: mesin tata letak (`doc.ts`), SVG (`svg.ts`), PDF (`pdf.ts`), hitungan (`calc.ts`), format.
  Keluarannya harus identik dengan prototipe. **Jangan ubah** mesin atau hasil dokumennya.
- `lib/documents/`: satu file per dokumen (`DocDef`: formulir, data contoh, template, `layout`), `registry.ts`,
  `state.ts` (`fresh`, `layout`, `thumb`), `validate.ts`, `shared.ts`/`kit.ts` (kolom dan blok bersama).
- `lib/documents/sample.ts`: deteksi kolom yang masih data contoh per kolom (`sampleFields`, `sampleKeys`,
  `sampleRows`), bukan dari flag `DocState.sample`. Saat `sample` true: kolom tak kosong yang sama dengan `D.sample`,
  kecuali `NETRAL` (cur, discType, disc, taxOn, taxName, tax, fee, feeName, title, method, payNote, notes, terms,
  valid, attach, close); kolom baru otomatis ikut diperiksa, jadi tambahkan ke `NETRAL` bila nilainya umum. Saat
  `sample` false: hanya `FIKTIF` (logo, identitas, kontak, rekening) terhadap contoh semua dokumen. Dipakai oleh
  dialog "Masih ada data contoh" di `download()` (semua format dan Bagikan), banner editor, `carry`, dan
  `nextDocument`. Nomor berikutnya: `nextNumber` di `lib/actions.ts` (abaikan tahun/tanggal). Uji E2E yang
  mengunduh data contoh wajib memakai `keepSample(page)` dari `helpers.ts`.
- `lib/store.ts`: `DocState` per dokumen + draf `localStorage` (`praktisin.draf.<id>`). Tanpa React.
- `lib/export/`: unduhan selain PDF. `raster.ts` membuat PNG/JPG dari `renderSvg` per halaman (font disisipkan
  sebagai `@font-face` data URI, digambar ke canvas; banyak halaman jadi ZIP lewat `fflate` yang dimuat lazy).
  `bytes.ts`: ukuran piksel (pt ÷ 72 × dpi, batas 16 juta piksel), pHYs PNG, dpi JFIF. `draft.ts`: file cadangan
  `.praktisin.json` (validasi Zod, batas 15 MB). `formats.ts`: pilihan format dan format terakhir
  (`praktisin.format.<id>`). Jangan memakai html2canvas atau tangkapan layar DOM.
- `lib/actions.ts`: salin data ke dokumen terkait, dokumen berikutnya, kosongkan, pilih template.
- `components/DocumentEditor.tsx`: editor. `editor/*` berisi kolom, angka, item, ringkasan, unggah, kustomisasi.
- `components/HeroSection.tsx`: mini editor invoice di beranda, memakai keadaan invoice yang sama dengan editor.
- `components/DownloadProvider.tsx`: validasi lalu buat PDF/PNG/JPG, unduh atau bagikan (`navigator.share`);
  `SuccessModal.tsx`: dialog setelah berkas dibuat (format, ukuran, halaman, Unduh Ulang format yang sama).
- `components/DownloadMenu.tsx`: tombol utama "Unduh PDF" + tombol panah "Pilihan format unduhan";
  `DraftMenu.tsx`: Ekspor/Impor Draf di samping Simpan Draf; `MenuButton.tsx`: menu WAI-ARIA (lembar bawah di HP).

## Perintah (di `web/`)

```bash
npm run dev            # pengembangan, http://localhost:3000
npm run lint           # harus 0 galat, 0 peringatan
npm run typecheck
npm test               # Vitest
npm run build          # ekspor statis ke out/
npm run test:e2e       # Playwright pada out/ (port 4173); selalu build dulu
npm start              # sajikan out/ di http://localhost:3000
```

## Aturan utama

- Keadaan dokumen immutable. Jangan pernah menulis `S.x = ...` pada objek dari store.
  Pakai `edit(id, { ... })` (ubah sebagian, tandai belum disimpan), `setState(id, s)` (ganti total,
  editor dipasang ulang), atau `ackLoaded`/`saveDraft`. Komponen membaca lewat
  `useSyncExternalStore(subscribe, () => getState(id))`.
- Di editor, React Hook Form adalah sumber nilai formulir; `form.subscribe` menyalin nilai ke store.
  Ubah nilai formulir lewat `form.setValue`, bukan lewat store.
- Jangan akses `ref.current` saat render; perbarui ref di efek atau handler.
- Lint: perbaiki akar masalahnya. Jangan menambah `eslint-disable`, mematikan aturan, atau mengubah konfigurasi lint.
- Jangan melewati, menghapus, atau melonggarkan uji. Uji E2E memakai `guard(page)`: galat konsol
  atau permintaan ke domain luar membuat uji gagal.
- Unduhan PDF tetap format dan tombol utama; validasi berjalan sebelum format apa pun diunduh atau dibagikan.
- Perilaku yang wajib tetap: pratinjau langsung, posisi kursor di kolom angka (`editor/inputs.tsx`),
  Urungkan (hapus item, atur ulang), draf, hero berbagi data invoice, ganti template tanpa kehilangan data.
- Tidak ada permintaan ke pihak ketiga (font dan pustaka di-bundle).
- Situs bisa berjalan di subpath (`NEXT_PUBLIC_BASE_PATH`, mis. `/praktisin` di GitHub Pages). `<Link>` dan
  `router.push` menambahkan basePath sendiri; jalur lain (`history.*`, `fetch`, `@font-face`, manifest) memakai
  `BASE_PATH` dari `lib/site.ts`, font dokumen lewat `fontUrl`. Di uji E2E, buka halaman dengan `at('/jalur/')`
  dari `helpers.ts`, lalu uji juga build subpath: `NEXT_PUBLIC_BASE_PATH=/praktisin npm run build` dan
  `NEXT_PUBLIC_BASE_PATH=/praktisin npm run test:e2e`.
- Font `lora` dan `playfair` adalah subset turunan bernama **Praktisin Serif** dan **Praktisin Display** (Reserved
  Font Name OFL). Kuncinya tetap ID data (draf lama); nama asli tidak boleh muncul di tabel `name` (selain hak cipta),
  di PDF (`pdfFontName`), atau di label. Lihat `THIRD_PARTY_NOTICES.md` dan `tests/unit/fonts.test.ts`.
- Gambar pratinjau tautan: `app/og.png/route.tsx` (berkas `/og.png`); metadata halaman memakai `og()` dari `lib/site.ts`
  agar gambar tetap ada saat halaman mengganti `openGraph`.
- Deploy: `.github/workflows/deploy.yml` (lint, typecheck, Vitest, build, GitHub Pages) setiap push ke `main`.
  Setelah mengubah dependensi, perbarui `web/public/licenses/THIRD_PARTY_LICENSES.txt` dengan `node scripts/licenses.mjs`.

## Menambah dokumen baru

1. Buat `web/src/lib/documents/<nama>.ts` yang mengekspor `DocDef` (contoh: `kuitansi.ts`): `id`, `slug`,
   `live`, `cat`, `icon` (nama di `IconName` dan `components/Icon.tsx`), `rel`, `paper`, `show`, `tpls`
   (pakai `tpl()`), `form` (pakai `f()`, `fBiz()`, `fCust()`, `fItems()`), `sample`, `file`, `layout(d, st)`.
2. Susun `layout` hanya dengan API `Doc` dan blok di `kit.ts`; jangan mengubah `lib/engine`.
3. Daftarkan di `ALL_DOCS` (`registry.ts`). Bila lanskap, tambahkan ke `isLand`. Halaman `/buat/<slug>/`,
   sitemap, direktori, dan galeri terbentuk otomatis.
4. Uji: tambahkan slug ke `SLUGS` di `web/tests/e2e/helpers.ts` (uji unduh PDF, PNG, dan JPG) dan uji unit tata letaknya.
   `tests/unit/parity.test.ts` membandingkan dengan 9 dokumen prototipe; dokumen baru tidak ada di
   prototipe, jadi batasi perbandingan itu pada dokumen prototipe secara eksplisit, jangan dihapus.
5. Jalankan lint, typecheck, `npm test`, build, lalu `npm run test:e2e`.
