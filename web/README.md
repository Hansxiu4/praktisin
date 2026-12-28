# Praktisin (web)

Generator dokumen bisnis dan pekerjaan berbahasa Indonesia: invoice, kuitansi, surat penawaran,
surat jalan, nota penjualan, CV, surat lamaran kerja, sertifikat, dan surat resmi. Pengguna mengisi
formulir, melihat pratinjau langsung, lalu mengunduh PDF (atau PNG/JPG, atau membagikannya). Semua
diproses di browser; isi formulir tidak dikirim ke server.

Situs ini juga memuat tools di `/tools/`: gabung, atur, kompres, kunci, dan beri nomor PDF; PDF ke gambar dan sebaliknya; konversi,
kompres, ubah ukuran, dan pas foto; kompres dan potong video serta ambil audio; ZIP; sertifikat massal; QR Code; link WhatsApp; dan
terbilang rupiah. File yang dipilih juga hanya diolah di browser.

Dibangun dengan Next.js 16 (App Router, ekspor statis), React 19, TypeScript, React Hook Form,
Tailwind CSS 4, Radix Dialog, jsPDF, fflate (ZIP), dan Zod.

## Format unduhan

| Pilihan | Keterangan |
| --- | --- |
| PDF | Format dan tombol utama ("Unduh PDF"). |
| PNG Standar / Tinggi | 150 atau 300 dpi, latar putih, dpi tersimpan di chunk pHYs. |
| JPG | 150 dpi, kualitas 0,9, latar putih. |
| Bagikan PDF / JPG | Hanya tampil bila `navigator.canShare` mendukung berkas (umumnya di HP). |

- Gambar dibuat dari daftar operasi yang sama dengan pratinjau dan PDF: tiap halaman dirender ke SVG dengan font
  dokumen tersisip (data URI), lalu digambar ke canvas. Ukuran piksel = lebar pt ÷ 72 × dpi (struk 80 mm memakai
  tinggi aktualnya). Bila lebih dari 16 juta piksel per halaman, dpi diturunkan otomatis dan pengguna diberi tahu.
- Dokumen lebih dari satu halaman diunduh sebagai ZIP berisi `<nama> - Halaman 01.png`, dan seterusnya.
- Format terakhir yang dipakai diingat per jenis dokumen (`praktisin.format.<id>`) dan ditandai di menu.
- Menu draf di samping "Simpan Draf": **Ekspor Draf** mengunduh `<nama>.praktisin.json` (template, warna, font,
  kertas, data, gambar); **Impor Draf** memuatnya kembali dengan validasi Zod (jenis dokumen, versi, isi, maks.
  15 MB) dan tombol Urungkan.

## Menjalankan

```bash
npm install
npm run dev          # server pengembangan di http://localhost:3000
npm run build        # ekspor statis ke out/
npm start            # sajikan out/ di http://localhost:3000
npm run serve -- 8080  # sajikan out/ di port lain
```

`out/` berisi HTML, CSS, JS, dan font saja, sehingga bisa diunggah ke hosting statis mana pun.

### Variabel lingkungan (saat build)

| Variabel | Contoh | Keterangan |
| --- | --- | --- |
| `NEXT_PUBLIC_BASE_PATH` | `/praktisin` | Subpath situs (basePath dan assetPrefix). Kosong = root domain. |
| `NEXT_PUBLIC_SITE_URL` | `https://hansxiu4.github.io/praktisin` | URL lengkap situs untuk canonical, Open Graph, sitemap, robots. |
| `NEXT_PUBLIC_CONTACT_EMAIL` | | Email kontak di footer; kosong = disembunyikan. |

Lihat `.env.example`. Di GitHub Pages, workflow `.github/workflows/deploy.yml` mengisi dua variabel pertama dari
`actions/configure-pages`, sehingga bila nanti memakai domain sendiri, situs otomatis kembali ke root.
Bila `CI` diisi (otomatis di GitHub Actions), `npm run build` gagal jika `NEXT_PUBLIC_SITE_URL` kosong, bukan https,
atau memuat localhost.

Mencoba build subpath secara lokal:

```bash
# nilai yang sama dipakai build dan E2E
export NEXT_PUBLIC_BASE_PATH=/praktisin NEXT_PUBLIC_SITE_URL=https://hansxiu4.github.io/praktisin
npm run build
npm run serve -- 8080 /praktisin   # http://localhost:8080/praktisin/
npm run test:e2e                   # E2E di bawah subpath (port 4174)
# Suite yang sama terhadap situs yang sudah terbit:
E2E_URL=https://hansxiu4.github.io NEXT_PUBLIC_BASE_PATH=/praktisin npx playwright test -c playwright.live.config.ts
```

Jalur absolut di kode harus melewati basePath: `<Link>` dan `router.push` menambahkannya sendiri; untuk
`history.replaceState`, `fetch`, `@font-face`, dan manifest pakai `BASE_PATH` dari `lib/site.ts` (font: `fontUrl`).

### Lisensi pihak ketiga

`public/licenses/` (ikut terbit di situs) berisi lisensi OFL untuk font dokumen dan
`THIRD_PARTY_LICENSES.txt` untuk pustaka npm produksi. Setelah mengubah dependensi, jalankan
`node scripts/licenses.mjs`.

## Pemeriksaan

```bash
npm run lint         # ESLint (termasuk aturan React Compiler)
npm run typecheck    # tsc --noEmit
npm test             # Vitest: perhitungan, multi-halaman, kesetaraan mesin dengan prototipe
npm run build && npm run test:e2e   # Playwright pada hasil build terbaru (port 4173)
```

Uji E2E memakai `out/`, jadi selalu jalankan `npm run build` lebih dulu. `tests/e2e/export.spec.ts`
membandingkan gambar halaman 1 dengan hasil rasterisasi PDF oleh pdf.js (`pdfjs-dist`). Pemasangan pertama
Playwright membutuhkan `npx playwright install chromium`.

## Struktur

| Folder | Isi |
| --- | --- |
| `src/app` | Rute: beranda, `/dokumen`, `/dokumen/[kategori]`, `/template`, `/buat/[dokumen]`, `/tools`, `/tools/[slug]`, halaman informasi, SEO (sitemap, robots, manifest, gambar OG). |
| `src/components` | UI. `DocumentEditor` adalah ruang kerja editor; `HeroSection` mini editor invoice di beranda; `DownloadProvider` membuat PDF; `SuccessModal` dialog setelah PDF dibuat. |
| `src/components/editor` | Bagian formulir: kolom, kolom angka, daftar item, ringkasan biaya, unggah gambar, kustomisasi. |
| `src/lib/engine` | Mesin tata letak, SVG, dan PDF. Hasilnya dijaga sama persis dengan prototipe oleh uji kesetaraan. |
| `src/lib/documents` | Definisi tiap dokumen (formulir, data contoh, template, tata letak) dan registri. |
| `src/lib/tools`, `src/components/tools` | Tools online: PDF, gambar, video, ZIP, sertifikat massal, QR Code, link WhatsApp, dan terbilang. Registri, mesin di Web Worker, panduan, dan komponennya. |
| `src/lib/store.ts` | Keadaan dokumen per jenis selama tab terbuka. |
| `src/lib/drafts` | Banyak draf per jenis di IndexedDB, dan penyalinan draf format lama. |
| `src/lib/export` | PNG/JPG (rasterisasi SVG), metadata dpi, ZIP, file cadangan draf. |
| `tests/unit`, `tests/e2e` | Vitest dan Playwright. |

## Keadaan dan data

- `store.ts` menyimpan satu `DocState` per dokumen selama tab terbuka. Keadaan tidak diubah di
  tempat: `edit(id, sebagian)` membuat objek baru dan memberi tahu pelanggan, `setState(id, s)`
  mengganti seluruh keadaan dan memasang ulang editor.
- Komponen membaca keadaan lewat `useSyncExternalStore(subscribe, () => getState(id))`, sehingga
  referensinya bisa langsung dipakai di `useMemo`.
- Editor memakai React Hook Form sebagai sumber nilai formulir; `form.subscribe` menyalin nilai ke
  store, dan pratinjau serta PDF dibuat dari store.
- Draf disimpan di IndexedDB (basis data `praktisin`). Draf format lama di `localStorage` (`praktisin.draf.<id>`) disalin otomatis
  dan salinan lamanya dibiarkan.

## Menambah dokumen

Lihat bagian "Menambah dokumen baru" di `CLAUDE.md` pada folder utama.
