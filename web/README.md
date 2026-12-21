# Praktisin (web)

Generator dokumen bisnis dan pekerjaan berbahasa Indonesia: invoice, kuitansi, surat penawaran,
surat jalan, nota penjualan, CV, surat lamaran kerja, sertifikat, dan surat resmi. Pengguna mengisi
formulir, melihat pratinjau langsung, lalu mengunduh PDF. Semua diproses di browser; isi formulir
tidak dikirim ke server.

Dibangun dengan Next.js 16 (App Router, ekspor statis), React 19, TypeScript, React Hook Form,
Tailwind CSS 4, Radix Dialog, dan jsPDF.

## Menjalankan

```bash
npm install
npm run dev          # server pengembangan di http://localhost:3000
npm run build        # ekspor statis ke out/
npm start            # sajikan out/ di http://localhost:3000
npm run serve -- 8080  # sajikan out/ di port lain
```

`out/` berisi HTML, CSS, JS, dan font saja, sehingga bisa diunggah ke hosting statis mana pun.

## Pemeriksaan

```bash
npm run lint         # ESLint (termasuk aturan React Compiler)
npm run typecheck    # tsc --noEmit
npm test             # Vitest: perhitungan, multi-halaman, kesetaraan mesin dengan prototipe
npm run build && npm run test:e2e   # Playwright pada hasil build terbaru (port 4173)
```

Uji E2E memakai `out/`, jadi selalu jalankan `npm run build` lebih dulu. Pemasangan pertama
Playwright membutuhkan `npx playwright install chromium`.

## Struktur

| Folder | Isi |
| --- | --- |
| `src/app` | Rute: beranda, `/dokumen`, `/dokumen/[kategori]`, `/template`, `/buat/[dokumen]`, halaman informasi, SEO (sitemap, robots, manifest, gambar OG). |
| `src/components` | UI. `DocumentEditor` adalah ruang kerja editor; `HeroSection` mini editor invoice di beranda; `DownloadProvider` membuat PDF; `SuccessModal` dialog setelah PDF dibuat. |
| `src/components/editor` | Bagian formulir: kolom, kolom angka, daftar item, ringkasan biaya, unggah gambar, kustomisasi. |
| `src/lib/engine` | Mesin tata letak, SVG, dan PDF. Hasilnya dijaga sama persis dengan prototipe oleh uji kesetaraan. |
| `src/lib/documents` | Definisi tiap dokumen (formulir, data contoh, template, tata letak) dan registri. |
| `src/lib/store.ts` | Keadaan dokumen per jenis dan draf di `localStorage`. |
| `tests/unit`, `tests/e2e` | Vitest dan Playwright. |

## Keadaan dan data

- `store.ts` menyimpan satu `DocState` per dokumen selama tab terbuka. Keadaan tidak diubah di
  tempat: `edit(id, sebagian)` membuat objek baru dan memberi tahu pelanggan, `setState(id, s)`
  mengganti seluruh keadaan dan memasang ulang editor.
- Komponen membaca keadaan lewat `useSyncExternalStore(subscribe, () => getState(id))`, sehingga
  referensinya bisa langsung dipakai di `useMemo`.
- Editor memakai React Hook Form sebagai sumber nilai formulir; `form.subscribe` menyalin nilai ke
  store, dan pratinjau serta PDF dibuat dari store.
- Draf disimpan di `localStorage` dengan kunci `praktisin.draf.<id>`.

## Menambah dokumen

Lihat bagian "Menambah dokumen baru" di `CLAUDE.md` pada folder utama.
