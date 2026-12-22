# Praktisin

Generator dokumen berbahasa Indonesia yang berjalan sepenuhnya di browser. Isi formulir, lihat pratinjau
langsung, lalu unduh dokumen sebagai PDF, PNG, atau JPG. Tidak perlu akun, dan data yang diisi tidak dikirim
ke server mana pun.

**Situs:** https://hansxiu4.github.io/praktisin/

![Editor invoice Praktisin: formulir di kiri, pratinjau dokumen di kanan](docs/screenshot-editor.png)

## Fitur

- **9 jenis dokumen:** invoice, kuitansi, surat penawaran, surat jalan, nota penjualan, CV, surat lamaran
  kerja, sertifikat, dan surat resmi, masing-masing dengan beberapa template.
- **Pratinjau langsung** yang sama persis dengan hasil unduhan, termasuk dokumen beberapa halaman.
- **Unduh PDF** (format utama), **PNG** 150/300 dpi, atau **JPG**; dokumen beberapa halaman sebagai ZIP.
  Di HP, dokumen bisa langsung dibagikan.
- **Kustomisasi:** template, warna, font, ukuran kertas, logo, dan foto (CV).
- **Perhitungan otomatis:** subtotal, diskon, pajak, dan terbilang dalam bahasa Indonesia.
- **Draf** tersimpan di browser, ekspor/impor draf sebagai berkas `.praktisin.json`, serta Urungkan.
- **Ganti template tanpa kehilangan data**, dan salin data ke dokumen terkait (mis. invoice ke kuitansi).
- **Privasi:** tanpa backend, tanpa pelacak, tanpa permintaan ke pihak ketiga; font dan pustaka di-bundle.
- **Aksesibel dan responsif:** diuji dengan axe (WCAG 2.2 AA) dari lebar 360 px sampai 1440 px.

## Teknologi

- [Next.js 16](https://nextjs.org) (App Router, ekspor statis), React 19, TypeScript
- React Hook Form, Zod, Tailwind CSS 4, Radix Dialog, Lucide
- jsPDF (PDF), fflate (ZIP), mesin tata letak sendiri untuk SVG/PDF/gambar
- Vitest dan Playwright (termasuk axe-core) untuk pengujian
- GitHub Actions dan GitHub Pages untuk deploy

## Menjalankan secara lokal

Butuh Node.js 20.9 atau lebih baru (CI memakai Node 24).

```bash
cd web
npm ci
npm run dev        # pengembangan di http://localhost:3000
```

Build dan pemeriksaan:

```bash
npm run lint && npm run typecheck && npm test
npm run build      # ekspor statis ke web/out/
npm start          # sajikan web/out/ di http://localhost:3000
npx playwright install chromium   # sekali saja
npm run test:e2e   # uji E2E pada hasil build
```

Situs dibangun di root domain secara default. Untuk subpath (seperti GitHub Pages proyek), isi
`NEXT_PUBLIC_BASE_PATH`; rinciannya ada di [`web/README.md`](web/README.md).

## Struktur

| Folder | Isi |
| --- | --- |
| `web/` | Aplikasi Next.js (kode utama). |
| `index.html`, `css/`, `js/`, `fonts/`, `vendor/` | Prototipe awal HTML/CSS/JS, dipakai sebagai acuan uji kesetaraan. |
| `.github/workflows/deploy.yml` | Lint, typecheck, Vitest, build, lalu deploy ke GitHub Pages setiap push ke `main`. |

## Deploy

Setiap push ke `main` menjalankan workflow **Deploy ke GitHub Pages**. Basis URL diambil dari
`actions/configure-pages`, sehingga bila nanti memakai domain sendiri, situs otomatis berjalan di root.

## Lisensi

Hak cipta kode Praktisin dimiliki pemiliknya; repositori ini publik untuk dilihat, tetapi **tidak** dirilis
dengan lisensi open source. Komponen pihak ketiga tetap di bawah lisensinya masing-masing; lihat
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
