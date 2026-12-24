# Audit kesiapan Online Tools
- Commit yang diaudit: `de7da14` (`main` = `origin/main`), 24 Desember 2026. Branch laporan: `audit/online-tools`.
- Semua uji, build, dan percobaan berjalan di klon sementara di luar repo. Source code repo tidak diubah.
- Tanda: **TERBUKTI** (ada kode, perintah, atau angka), **DUGAAN** (alasan kuat, belum diuji), **TIDAK BISA DIUJI**.
- Jalur berkas relatif terhadap `web/src/` kecuali disebut lain. Ukuran KB = 1.000 byte, gzip level 9.
- Mesin: Apple M2, RAM 8 GB, macOS 27.0.1, Node 24.15. Browser: Chromium 161 dan WebKit 27.2 bawaan Playwright.

## 1. Putusan: SIAP BERSYARAT
Fondasinya sehat: semua pemeriksaan lolos, mesin PDF berjalan di Web Worker, dan sertifikat 500 nama selesai kurang dari 3 detik sebagai satu PDF. Tiga syarat sebelum tool pertama terbit:
1. Provider dokumen keluar dari layout akar (T-01), agar halaman tool tidak membawa kode editor.
2. Ada Tools Registry terpisah dari `DocDef` (T-02).
3. Teks Privasi, Cookie, dan Syarat ikut menyebut tools (T-08).

Untuk sertifikat massal ada syarat tambahan: nama yang tidak bisa dicetak wajib ditolak, bukan dihapus diam-diam (T-03).

### Angka dasar
| Pemeriksaan | Hasil | Waktu |
| --- | --- | --- |
| `npm run lint`, `npm run typecheck` | 0 galat, 0 peringatan | 4,0 dan 2,6 dtk |
| `npm test` | 491 uji lolos, 12 berkas | 25,9 dtk |
| `npm run build` (subpath) | 30 halaman statis | 6,8 dtk |
| `npm run test:e2e` (subpath) | 118 uji lolos | 72,5 dtk |
| `npm audit` | 1 celah tinggi (`pdfjs-dist`, hanya dev) | |
| CI di GitHub, 4 run sukses terakhir | sekitar 4 sampai 6 menit | |

JavaScript awal (skrip di HTML, tanpa polyfill `noModule` 39,5 KB yang dilewati browser modern):

| Halaman | Mentah | Gzip |
| --- | --- | --- |
| `/` | 825 KB | 261 KB |
| `/dokumen/` | 839 KB | 266 KB |
| `/buat/invoice/` | 923 KB | 295 KB |
| Prototipe tool, struktur sekarang | 814 sampai 836 KB | 257 sampai 265 KB |
| **Prototipe tool, provider dipisah** | **645 KB** | **202 KB** |

**Anggaran halaman tool: maksimal 215 KB gzip JavaScript awal.** Dasarnya 202 KB hasil prototipe (termasuk Navbar) ditambah sekitar 13 KB untuk tool itu sendiri. Library PDF, Excel, dan ZIP hanya dimuat setelah pengguna memilih file atau menekan tombol. Ditolak: 150 KB, karena React DOM dan satu chunk kerangka terbesar berikutnya saja sudah 118 KB.

## 2. Temuan (tidak ada P0)
### P1: selesaikan sebelum tool terkait terbit
- **T-01. Layout akar membawa kode dokumen ke semua halaman. TERBUKTI.** `app/layout.tsx:43-47` memasang `DownloadProvider`, `LeaveGuard`, dan `DraftNotices` di semua halaman. `DownloadProvider.tsx:6-14` mengimpor registry, validasi Zod, mesin, dan store. Akibatnya `/tentang/` yang hanya berisi teks memuat 258 KB. Prototipe yang memindahkan ketiganya ke layout `(site)` dan `buat` menurunkan halaman tool menjadi 202 KB, dan **118 dari 118 uji E2E lama tetap lolos**. Ditolak: memecah isi `DownloadProvider` dengan import dinamis, karena menyentuh alur unduh dokumen yang sudah stabil.
- **T-02. Registry, pencarian, dan panduan hanya mengenal dokumen. TERBUKTI.** `DocDef` (`lib/documents/types.ts:67-93`) mewajibkan `paper`, `tpls`, `form`, `sample`, dan `layout`. Tool tidak punya semua itu. Yang terikat dokumen:

| Bagian | Bukti | Tindakan |
| --- | --- | --- |
| Pencarian | `lib/search.ts:7-24`, `DocumentSearch.tsx:34-38` | terima entri umum `{ name, short, keys, desc, href, icon }` |
| Navbar | `MEGA` di `Navbar.tsx:14-18`, `cur` di `:27` | tambah satu tautan Tools |
| Panduan | `DocumentGuide.tsx:8-9`, `lib/documents/guides.ts` | pisahkan tampilan dari pengambilan data |
| Breadcrumb data | `docCrumbs` di `registry.ts:27-30` | buat `toolCrumbs`; `Crumb.tsx` dipakai apa adanya |
| Dialog sukses | `SuccessModal.tsx:19,64,111` | jangan dipakai; buat panel hasil tool |
| Bagikan | `DownloadProvider.tsx:46-67` | pindahkan ke `lib/export/share.ts` |
| Ikon, sitemap | `DocIcon.tsx:7,19`, `app/sitemap.ts:10-20` | tools memakai `Icon` (Lucide); tambah tools aktif ke sitemap |

Ditolak: menjadikan tool sebagai `DocDef` dengan kolom kosong. `fresh`, `layout`, draf, dan galeri akan ikut memprosesnya.
- **T-03. Huruf di luar font dihapus tanpa peringatan. TERBUKTI.** `Doc.clean` (`lib/engine/doc.ts:95-103`) membuang huruf yang tidak ada di 199 huruf font. Hasil uji pada sertifikat: `محمد` dan `李明` menjadi sertifikat **tanpa nama**, `Ahmad 😀` menjadi `Ahmad`, dan `Nguyễn Văn` menjadi `Nguyen Van`. Pada satu dokumen pengguna melihatnya di pratinjau; pada 500 dokumen tidak. Periksa sebelum membuat: bandingkan nama dengan hasil `clean`, tandai barisnya. Ditolak: mengubah mesin (dilarang CLAUDE.md) dan menambah font Arab/CJK (berkasnya besar dan butuh penyusunan huruf khusus).
- **T-04. Batas panjang hanya ada di formulir, bukan di validasi. TERBUKTI.** `lib/documents/validate.ts:10-17` tidak memeriksa `max`. Nama 200 huruf lolos `validate` tanpa galat, padahal batas formulir 60 (`sertifikat.ts:14`). Data dari Excel tidak melewati formulir, jadi tool massal wajib memeriksa `max` tiap kolom sendiri.
- **T-05. Ukuran ZIP ditentukan oleh logo. TERBUKTI.** Setiap PDF menyimpan salinan logo sendiri. Tanpa logo 24 KB per PDF; dengan logo 600 x 450 bertekstur padat 484 KB per PDF, 460 KB di antaranya logo. Untuk 500 nama: 12 MB dibanding 242 MB. Satu PDF gabungan hanya menyimpan logo satu kali (1,2 MB). Batasi berdasarkan perkiraan ukuran (PDF pertama x jumlah), bukan jumlah nama saja.

### P2: selesaikan pada tugas terkait
- **T-06. `pdfjs-dist` 5.7.284 punya celah tinggi. TERBUKTI.** GHSA-hq66-cqwq-w95j, JavaScript berjalan saat membuka PDF berbahaya, diperbaiki di 6.2.108. Saat ini hanya dipakai uji (`tests/e2e/export.spec.ts:12-13`) terhadap PDF buatan sendiri, jadi risikonya rendah. Jangan pernah memakai versi ini untuk pratinjau PDF pengguna.
- **T-07. Memasukkan JPEG mentah ke PDF mengabaikan EXIF. TERBUKTI.** Foto tegak (orientasi 6) menjadi halaman mendatar yang rebah. Lewat `createImageBitmap` dan canvas, orientasi 1, 3, 6, dan 8 benar di Chromium dan WebKit.
- **T-08. Teks hukum hanya membahas dokumen. TERBUKTI.** `app/(site)/privasi/page.tsx:17-24`, `cookie/page.tsx:18-23`, dan `syarat/page.tsx:17-24`. Rincian perubahan di bagian 5.4.
- **T-09. PDF terpotong bisa "berhasil" dengan 0 halaman. TERBUKTI.** `@cantoo/pdf-lib` membuka PDF yang terpotong setengah tanpa galat dan menghasilkan 0 halaman. Aturan: 0 halaman = file rusak.
- **T-10. Gabung PDF membuang formulir, penanda, dan keabsahan tanda tangan digital.** Formulir dan penanda: TERBUKTI (`AcroForm` dan daftar isi hilang di hasil). Tanda tangan digital: DUGAAN, tidak diuji. Wajib diberitahukan di halaman.
- **T-11. Draf terikat pada origin `github.io` milik akun. DUGAAN kuat.** Penyimpanan browser dipisah per origin, bukan per subpath, sehingga situs lain di akun GitHub yang sama dapat membaca draf. Ini alasan tambahan untuk pindah ke domain sendiri.

### P3: catatan
- **T-12. Nama file beraksen jadi janggal. TERBUKTI.** `José Andrés` menjadi `Jose- Andre-s.pdf` (`lib/documents/state.ts:81-82`, tanda aksen hasil NFKD diganti `-`). Tool memakai fungsi nama file sendiri yang membuang tanda aksen lebih dulu.
- **T-13. `terbilang` hanya cocok untuk angka bersih. TERBUKTI.** `"1.500.000"` dan `"Rp1500"` menjadi `nol`, `-5` menjadi `lima`, pecahan dibuang, dan batasnya di bawah 10^15 (`lib/engine/format.ts:57-70`). `parseNum` (`editor/inputs.tsx:11-17`) mengubah `1,500,000` menjadi `0`. Tool butuh pembaca teks sendiri; `terbilang` tetap dipakai.
- **T-14. `FAQPage` di beranda (`app/(site)/page.tsx`) tidak lagi memberi tampilan khusus. TERBUKTI.** Google menghentikannya 7 Mei 2026. Tidak merusak, jadi tidak perlu dihapus, tetapi jangan ditambahkan di tools.

### Yang bisa langsung dipakai ulang
| Bagian | Berkas | Catatan |
| --- | --- | --- |
| Dialog, toast, breadcrumb, ikon | `ui/dialog.tsx`, `AskDialog.tsx`, `Toaster.tsx`, `Crumb.tsx`, `Icon.tsx` | tidak terikat dokumen |
| Simpan file, terbilang | `lib/export/save.ts`, `lib/engine/format.ts` | apa adanya |
| PDF dan tata letak | `lib/engine/pdf.ts`, `lib/documents/state.ts` | terbukti berjalan di Worker |
| ZIP, PNG, DPI | `fflate`, `lib/export/bytes.ts` | pakai `Zip` bertahap, bukan `zipSync` seperti `raster.ts:94-99` |
| Pola unggah | `editor/UploadLogo.tsx` | hanya pola; komponennya terikat editor dan memeriksa `file.type`, bukan isi |
| IndexedDB | `lib/drafts/db.ts` | jangan dipakai tools; skemanya khusus draf |

## 3. Rancangan arsitektur
### 3.1 Struktur folder
```
web/src/
  app/(site)/layout.tsx          + DocProviders
  app/buat/layout.tsx            baru: DocProviders
  app/tools/layout.tsx           Navbar + main + Footer, tanpa DocProviders
  app/tools/page.tsx             daftar tool aktif
  app/tools/[slug]/page.tsx      generateStaticParams dari TOOLS, dynamicParams = false
  components/DocProviders.tsx    DownloadProvider + LeaveGuard + DraftNotices
  components/tools/              satu komponen klien per tool, lalu FileDrop, FileList, ResultPanel
  lib/tools/registry.ts          metadata ringan, aman untuk klien
  lib/tools/guides.ts            panduan, hanya komponen server
  lib/tools/transfer.ts          serah terima file di memori
  lib/tools/<slug>/              fungsi murni dan <slug>.worker.ts
```

Halaman mengikuti pola `app/buat/[dokumen]/page.tsx`: `generateMetadata`, canonical relatif, `og()`, dan BreadcrumbList. Judul, lead, panduan, dan formulir awal dirender ke HTML oleh server, sehingga terisi sebelum JavaScript. Subpath ditangani `<Link>` dan `SITE_URL`. Ditolak: satu folder rute per tool, karena metadata dan breadcrumb akan disalin enam kali.

### 3.2 Tools Registry
```ts
export interface ToolDef {
  id: string;            // tetap, tidak ikut berubah bila slug berubah
  slug: string;          // /tools/<slug>/
  live: boolean;         // false: tidak ada halaman, tautan, pencarian, atau sitemap
  name: string;
  short: string;         // breadcrumb dan kartu
  desc: string;
  keys: string;          // sinonim pencarian
  icon: ToolIcon;
  col: ColorKey;
  group: 'teks' | 'pdf' | 'qr' | 'massal';
  rel: { tools: string[]; docs: string[] };
  accept?: { kinds: FileKind[]; maxFiles: number; maxFileBytes: number; maxTotalBytes: number };
}
export const TOOLS = ALL_TOOLS.filter((t) => t.live);
```

Semua kolom wajib kecuali `accept`. Komponen dipetakan di halaman lewat peta terpisah, bukan di registry, supaya pencarian tidak menarik kode semua tool. Judul dan deskripsi SEO ada di `lib/tools/guides.ts` (sisi server), sama seperti dokumen. Ditolak: sistem plugin atau konfigurasi formulir umum. Enam tool ini terlalu berbeda untuk satu mesin formulir.

### 3.3 Batas tanggung jawab
| Lapisan | Isi | Larangan |
| --- | --- | --- |
| Fungsi murni | baca nomor, isi QR, cek jenis file, pemetaan kolom, nama file | tanpa React, DOM, dan jaringan |
| Web Worker | gabung PDF, gambar ke PDF, sertifikat massal, baca Excel | tanpa akses UI; kirim progres per file |
| Komponen | keadaan, fokus, pesan, unduh | tanpa pengolahan file berat |

Worker dengan `new Worker(new URL('./x.worker.ts', import.meta.url), { type: 'module' })` **TERBUKTI** jalan pada static export dan subpath di Chromium dan WebKit: 50 sertifikat, hasilnya sama 108.618 byte. Tanpa Worker, 100 sertifikat membekukan layar 391 ms; dengan Worker 12 ms. Batal = `worker.terminate()`, lalu Worker baru untuk proses berikutnya. Terbilang, link WhatsApp, dan QR tidak memakai Worker karena hitungannya singkat.

### 3.4 Memindahkan hasil antartool: pilih memori
| Cara | Kelebihan | Alasan ditolak atau dipilih |
| --- | --- | --- |
| **Memori modul (dipilih)** | tanpa salinan, tidak meninggalkan jejak di perangkat | hilang saat muat ulang; hasil tetap bisa diunduh |
| IndexedDB | bertahan setelah muat ulang | file orang lain tertinggal di komputer bersama, perlu pembersihan, kuota, dan teks privasi baru |
| `sessionStorage` | sederhana | hanya teks; file harus menjadi base64 dan kuotanya kecil |

Bentuknya: `offer(files: File[], from)` dan `take()` yang mengosongkan titipan setelah diambil. Navigasi `<Link>` mempertahankan memori; pola ini sudah dipakai `lib/store.ts` antara hero dan editor. Dari dokumen, `DownloadProvider` cukup memanggil `offer(last.files)` saat pengguna memilih "Gabung dengan PDF lain".

### 3.5 Komponen: sekarang atau ditunda
| Buat sekarang | Saat dibutuhkan pertama | Tunda sampai ada dua pemakai nyata |
| --- | --- | --- |
| `DocProviders`, `ToolPage`, `ToolGuide`, `lib/export/share.ts` | `FileDrop`, `FileList`, `Progress`, `ResultPanel` (bersama Gambar ke PDF, lalu dipakai Gabung PDF) | pratinjau halaman PDF, pemetaan kolom umum, riwayat file, antrean multi-Worker, `transfer.ts` |

### 3.6 UI/UX
- **Navbar:** satu tautan "Tools" setelah "Template", juga di menu HP. Tanpa mega menu kedua. **Kaki halaman:** satu tautan.
- **Beranda:** satu bagian kecil berisi tool yang aktif, setelah daftar dokumen. Hero dan urutan lain tetap.
- **Pencarian:** dokumen dan tools dalam satu daftar dengan label jenis. Placeholder dan "Saran dokumen" (`DocumentSearch.tsx:72-89`) disesuaikan. Tool dengan `live: false` tidak tampil di mana pun, termasuk label "segera hadir".
- **Kerangka tool:** judul dan lead, area kerja, hasil, lalu panduan. Alur file: pilih atau seret, daftar file, proses, hasil.
- **Seret file** hanya tambahan. Tombol pilih file tetap ada, dan urutan file punya tombol Naik dan Turun untuk keyboard.
- **Progres:** `<progress>` dengan teks "12 dari 100"; pengumuman pembaca layar tiap 10%, bukan tiap file. Tombol Batal selalu ada.
- **Selesai:** fokus pindah ke judul hasil. Galat ditulis di samping file atau barisnya dan diumumkan dengan `role="alert"`.
- **Bagikan** hanya tampil bila `navigator.canShare({ files })` benar. Unduh selalu ada.
- **360 dan 390 px:** satu kolom, tombol utama selebar layar, nama file dibungkus, tabel nama menjadi kartu.
- **768 px:** satu kolom maksimal 680 px (sama dengan editor sekarang).
- **1440 px:** dua kolom untuk QR dan sertifikat (isian, pratinjau); tool lain satu kolom.
- **Sentuh:** target minimal 44 px sudah tersedia di `.btn` dan `.sm` (`app/globals.css:67,74`). Uji axe 390 px dan luapan memakai pola `tests/e2e/layout.spec.ts`, ditambah 360 px.

## 4. Library pilihan
Versi dan tanggal dari registry npm, celah dari OSV dan `npm audit` (24 Desember 2026). Ukuran dari esbuild, minify, tree-shaking.

| Kebutuhan | Kandidat | Versi, rilis | Lisensi | Celah | Gzip | Putusan |
| --- | --- | --- | --- | --- | --- | --- |
| QR | **uqr** | 0.1.3, 3 Apr 2026 | MIT | tidak ada | 4,0 KB | **Pakai**: matriks saja, SVG buatan sendiri |
| | qrcode-generator | 2.0.4, 7 Agu 2025 | MIT | tidak ada | 7,7 KB | cadangan bila uqr berhenti dirawat |
| | qrcode | 1.5.4, 5 Agu 2024 | MIT | tidak ada | 9,6 KB | tolak: lebih besar, membawa dependensi CLI |
| | qr-code-styling | 1.9.2, 11 Apr 2025 | MIT | tidak ada | 14,9 KB | tolak: gaya hias mengurangi keterbacaan |
| Gabung PDF | **@cantoo/pdf-lib** | 2.11.1, 15 Sep 2026 | MIT | tidak ada | 258 KB | **Pakai**, lazy di Worker: membuka PDF bersandi |
| | pdf-lib | 1.17.1, 6 Nov 2021 | MIT | tidak ada | 211 KB | tolak: 5 tahun tanpa rilis, sandi tidak didukung |
| Buat PDF | **jspdf** | 4.2.1, 17 Mar 2026 | MIT | tidak ada | 136 KB | **Pakai**: sudah terpasang, cukup untuk gambar |
| Pratinjau PDF | pdfjs-dist | 6.5.438, 1 Nov 2026 | Apache-2.0 | tidak ada | 134 + 381 KB | **Tunda**: cukup nama, ukuran, jumlah halaman |
| Excel | **read-excel-file** | 9.3.32, 22 Des 2026 | MIT | tidak ada | 19 KB | **Pakai** |
| | exceljs | 4.4.0, 19 Okt 2023 | MIT | 2 dependensi | 269 KB | tolak: `unzipper` (tinggi), `uuid` (sedang) |
| | xlsx (npm) | 0.18.5, 24 Mar 2022 | Apache-2.0 | 2 tinggi | 113 KB | **Dilarang** |
| CSV | **papaparse** | 5.7.2, 14 Des 2026 | MIT | tidak ada | 7,4 KB | **Pakai**: tanda kutip, baris baru, dan `;` benar |
| ZIP | **fflate** | 0.8.4, 7 Des 2026 | MIT | tidak ada | 2,9 KB | **Pakai**: sudah terpasang |

- `xlsx` 0.18.5 di npm terkena CVE-2023-30533 (prototype pollution) dan CVE-2024-22363 (ReDoS), dan SheetJS tidak lagi merilis ke npm. Alternatif resminya 0.20.3 dari `cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`. Pakai hanya bila `.xls` lama benar-benar wajib, dengan catatan OSV tetap menandai 0.20.3 karena datanya tidak mencatat versi perbaikan.
- Semua lisensi pilihan permisif dan cocok dengan `THIRD_PARTY_NOTICES.md`. Setelah memasang: jalankan `node scripts/licenses.mjs`.
- Pembaca QR (`jsqr`, `zxing-wasm`) hanya untuk uji. `zxing-wasm` harus diberi berkas wasm lokal agar tidak mengambil dari CDN.

## 5. Hasil percobaan, batas, dan keamanan
Memori = puncak RSS proses halaman, sudah termasuk 120 MB (Chromium) atau 167 MB (WebKit) saat kosong; proses GPU tidak dihitung. **Tidak satu pun angka ini terbukti di HP sungguhan.** Semua foto dan PDF uji sintetis.

### 5.1 QR
Uji: 4 isi x 5 kondisi (putar, perspektif, buram, derau) dengan jsQR dan ZXing, lalu SVG asli di browser.

| Yang diuji | Hasil | Batas yang diusulkan |
| --- | --- | --- |
| Logo, koreksi H | ZXing 20/20 sampai sisi logo 35% | sisi logo maksimal **20%** lebar QR |
| Logo, koreksi M | gagal mulai 28% (18/20), 30% (13/20) | bila ada logo, koreksi dikunci **H** |
| Kontras | 2,17: jsQR 3/20; 1,67: ZXing 12/20; 4,5: ZXing 20/20 | rasio minimal **4,5**, gelap di atas terang |
| Margin 0 di latar hitam | 0/20 di kedua pembaca | margin **4 modul**, tidak bisa dimatikan |
| Kepadatan dengan logo | pembaca bawaan macOS gagal mulai versi 12 sampai 18 | dengan logo maksimal **100 byte** |
| Kepadatan tanpa logo | pembaca bawaan gagal di versi 24 (1/4) | tanpa logo maksimal **300 byte**, koreksi M |

QR biru berlogo 22% dari SVG terbaca jsQR di Chromium dan WebKit untuk semua isi. Warna terbalik terbaca di uji ini, tetapi tetap ditolak karena pembaca lama belum diuji. jsQR lemah terhadap gangguan bahkan tanpa logo (16/20), jadi ZXing dipakai sebagai acuan.

### 5.2 Gabung PDF, gambar, dan sertifikat (di Worker)
| Percobaan | Chromium | WebKit |
| --- | --- | --- |
| Gabung 9 PDF, 49,6 MB, 36 halaman | 0,08 dtk, 390 MB | 0,07 dtk, 460 MB |
| 20 foto 12 MP berbeda (79 MB) ke PDF | 2,8 dtk, 449 MB, hasil 38 MB | 3,4 dtk, 703 MB, hasil 68 MB |
| 50 foto 12 MP, 20 di antaranya berbeda (198 MB) | 6,6 dtk, 667 MB | tidak diuji |
| 3 foto 48 MP | 0,6 dtk, 428 MB | 1,0 dtk, 502 MB |
| Sertifikat 10, satu PDF / ZIP | 0,2 dtk, 0,5 MB / 0,8 dtk, 4,8 MB | tidak diuji |
| Sertifikat 100, satu PDF / ZIP | 0,4 dtk, 0,6 MB / 6,8 dtk, 48 MB | 0,6 dtk / 6,4 dtk |
| Sertifikat 500, satu PDF | 1,0 dtk, 1,2 MB, 232 MB | 2,1 dtk, 1,2 MB, 403 MB |
| Sertifikat 500, ZIP, logo padat | 33 dtk, 242 MB, **783 MB** | 31 dtk, 242 MB, **1.106 MB** |
| Sertifikat 500, ZIP, tanpa logo | 1,5 dtk, 12 MB, 320 MB | 1,8 dtk, 12 MB, 322 MB |

- Waktu gabung tidak termasuk membaca file dari disk. Jumlah halaman dan isi ZIP diperiksa ulang dengan pypdf.
- PDF bersandi: RC4, AES-128, dan AES-256 terbuka dengan sandi benar; sandi salah ditolak. Ukuran dan rotasi halaman tetap.
- PDF kosong dan file palsu ditolak; `startxref` rusak diperbaiki otomatis; terpotong lihat T-09.
- PNG transparan diberi latar putih. WebP dan JPEG CMYK terbaca di kedua browser.
- **Bawaan sertifikat massal: satu PDF** untuk dicetak. ZIP adalah pilihan kedua untuk dibagikan satu per satu.

### 5.3 Aturan dan batas per tool
Jenis file ditentukan dari byte awal: `%PDF-` dalam 1.024 byte pertama, `FF D8 FF`, tanda PNG, `RIFF....WEBP`, `PK 03 04` untuk xlsx.

| Tool | Batas | Aturan penting |
| --- | --- | --- |
| Terbilang | 0 sampai 999.999.999.999.999 | titik = ribuan, koma = sen; `1,500,000` dan angka negatif ditolak dengan contoh benar |
| Link WhatsApp | 8 sampai 15 digit, pesan 1.000 huruf | buang spasi, `-`, `()`; `08` dan `+62` menjadi `62`; `620812` menjadi `62812`; `8xx` ditanya; `encodeURIComponent` |
| QR | lihat 5.1 | tautan hanya `http` dan `https`; WiFi meloloskan `\ ; , : "`; peringatkan bahwa sandi WiFi terbaca siapa pun |
| Gambar ke PDF | 20 file, 25 MB per file, 80 MB total, 50 MP per gambar | sisi panjang diperkecil ke 3.508 px (A4 300 dpi), JPEG 0,88; HEIC ditolak dengan saran |
| Gabung PDF | 20 file, 50 MB total, 500 halaman | minta sandi per file; 0 halaman = rusak; urutan bisa diubah; peringatan formulir (T-10) |
| Sertifikat massal | 500 baris, file 5 MB, isi xlsx terbuka 50 MB; ZIP maksimal 50 MB perkiraan | periksa T-03 dan T-04, tampilkan semua baris bermasalah sebelum membuat |

Batas jumlah halaman, 50 MP, dan batas ukuran file adalah pilihan rancangan dari angka di atas, bukan titik gagal yang terukur.

Kasus Excel dan CSV yang **TERBUKTI** perlu ditangani:
- `007` sebagai teks tetap `007`, sebagai angka menjadi `7`. NIK 16 digit bertipe angka berubah (`...3456` menjadi `...3300`): tolak angka di atas 15 digit dan minta kolom diformat sebagai teks.
- Tanggal menjadi objek `Date` UTC: format dengan UTC agar tidak mundur sehari. Tanggal berupa teks dibiarkan.
- Rumus memakai hasil tersimpan. Rumus tanpa hasil dan sel galat menjadi kosong: tandai barisnya, jangan dianggap kosong biasa.
- `.xls` lama dikenali dan ditolak library: tampilkan saran simpan sebagai `.xlsx`.
- CSV: BOM dan pemisah `;`, `,`, tab terdeteksi. Tanda kutip tidak tertutup menggabungkan baris: hentikan bila ada `MissingQuotes`, tetapi abaikan `UndetectableDelimiter` pada CSV satu kolom.
- CSV dari Excel Windows bisa bukan UTF-8: coba UTF-8 ketat, lalu Windows-1252, dan tampilkan pratinjau 5 baris.

Umum: nama ganda diberi nomor urut di depan, bukan ditimpa. Nama file dibersihkan dari karakter terlarang, dipotong 90 huruf, dan nama khusus Windows (`CON`, `NUL`) diberi awalan. Memori habis atau Worker mati menampilkan "Perangkat kehabisan memori. Kurangi jumlah file." dan daftar file tetap ada. Pembatalan tidak meninggalkan hasil sebagian.

### 5.4 Privasi dan keamanan
- **Tanpa kirim ke server: TERBUKTI.** Saat memproses file, semua permintaan tercatat hanya `GET` atau `HEAD` ke asal sendiri, tanpa isi. `guard(page)` (`tests/e2e/helpers.ts:18-27`) menolak domain lain; untuk tools tambahkan penolakan `POST`, `PUT`, dan `sendBeacon`.
- **CSP dengan `connect-src 'self'`** membuat pengiriman ke domain lain diblokir browser. Diuji pada prototipe: 115 dari 118 E2E lolos. Tiga yang gagal mengimpor pdf.js dari `blob:` di kode ujinya; tanpa CSP ketiganya lolos. Butuh hosting yang mendukung header.

| Risiko | Penilaian | Penanganan |
| --- | --- | --- |
| Bom ZIP di xlsx | TERBUKTI: 195 KB mengembang menjadi 200 MB | baca `originalSize` lewat filter `fflate` sebelum membuka; ukuran itu bisa dipalsukan, jadi tetap beri batas waktu Worker |
| PDF berbahaya | halaman disalin, tidak ditampilkan | jangan pakai pdf.js lama (T-06); batas waktu 60 detik |
| SVG sebagai gambar | bisa memuat skrip dan tautan luar | tolak untuk semua unggahan, termasuk logo QR |
| Nama file | berisi HTML atau jalur | tampilkan sebagai teks React; bersihkan untuk ZIP |
| Isi Excel | teks biasa | tidak pernah masuk ke `dangerouslySetInnerHTML`; `renderSvg` tetap jalur satu-satunya |
| CSV formula injection | hanya bila kita **menulis** CSV | bila mengekspor laporan galat: beri `'` di depan `=`, `+`, `-`, `@`, tab |

| Teks yang berubah | Saat tools ditambahkan | Saat analytics | Saat iklan |
| --- | --- | --- | --- |
| Privasi | file diolah di memori dan hilang saat tab ditutup; tidak disimpan sebagai draf; data peserta milik pihak lain | penyedia, data yang dikirim, masa simpan, cara menolak | pihak ketiga, personalisasi, persetujuan |
| Cookie | hanya bila ada kunci penyimpanan baru | "tidak memasang cookie iklan atau pelacak" (`:8,16`) ditinjau ulang | kalimat itu wajib diganti |
| Syarat | hak atas file, sandi PDF hanya untuk file sendiri, sertifikat massal wajib berizin, periksa QR sebelum dicetak | tidak ada | ketentuan iklan |
| Lainnya | `app/(site)/page.tsx:35`, `lib/site.ts:9,20-21`, `manifest.ts:8` | "tidak dikirim ke server" harus tetap benar | sama |

Analytics dan iklan juga melanggar aturan "tidak ada permintaan ke pihak ketiga" di CLAUDE.md dan menggagalkan `guard`. Keduanya butuh keputusan pemilik terlebih dahulu.

### 5.5 SEO
- Tiap tool punya title, description, canonical, dan panduan sendiri (200 sampai 350 kata, tanpa klaim hukum), diuji seperti `tests/unit/guides.test.ts`. Data terstruktur: `BreadcrumbList` dan `WebApplication` dengan `offers.price` 0.
- Tampilan khusus aplikasi di Google mensyaratkan rating atau ulasan. Kita tidak punya, jadi jangan mengarangnya.
- **QR satu halaman.** Keempat jenis memakai alat, hasil, dan panduan yang sama; halaman terpisah hanya berbeda satu kolom isian dan menjadi halaman kembar. Jenis dipilih dengan tab. `?jenis=wifi` boleh ada dengan canonical ke halaman utama. Pisahkan hanya bila sebuah jenis punya fungsi sendiri, misalnya cetak kartu meja WiFi.
- Aturan umum: satu niat pengguna = satu halaman. Tidak ada halaman per format, kota, atau profesi.
- `/buat/kuitansi/` dan `/buat/sertifikat/` ditautkan dua arah dengan Terbilang dan Sertifikat Massal. Fokusnya berbeda: satu dokumen dibanding banyak data. Volume pencarian tidak diperiksa.

## 6. Hosting, migrasi, dan risiko
### 6.1 Cloudflare Workers Static Assets (dokumentasi resmi, 24 Desember 2026)
| Hal | GitHub Pages sekarang | Perubahan |
| --- | --- | --- |
| Root path | `/praktisin` | `NEXT_PUBLIC_BASE_PATH` kosong, `NEXT_PUBLIC_SITE_URL` domain baru; kode sudah mendukung |
| Konfigurasi | tidak ada | `wrangler.jsonc`: `assets.directory: ./out`, `html_handling: auto-trailing-slash`, tanpa Worker |
| 404 | `404.html` otomatis | `not_found_handling: "404-page"` |
| Header | tidak bisa diatur | berkas `_headers` di `public/`: CSP, `nosniff`, `Referrer-Policy` |
| Cache | 600 detik untuk semua, termasuk file ber-hash (TERBUKTI) | bawaan `max-age=0, must-revalidate`; `/_next/static/*` diberi `immutable` |
| Batas | | 20.000 file per versi (gratis), 25 MiB per file. Kita: 165 file, 4,8 MB. Permintaan file statis gratis |
| Deploy | setelah uji lolos | tetap: ganti job `deploy` dengan `wrangler deploy` atas artifact `out/` yang sama; token di secret |
| Rollback | jalankan ulang workflow lama | `wrangler rollback` atau dasbor |

Perhatian: header yang cocok di dua aturan digabung dengan koma, jadi `Cache-Control` jangan ditulis di `/*`. Setelah deploy atau rollback, tab lama bisa meminta chunk yang sudah tidak ada; pesan "Pustaka PDF gagal dimuat" sudah ada, tambahkan ajakan muat ulang. Ditolak: Worker di depan aset, karena menambah kuota permintaan tanpa manfaat bagi situs statis.

### 6.2 Pengalihan dan pemindahan draf (hanya rancangan)
IndexedDB dan localStorage terikat origin. Mengalihkan alamat lama secara langsung membuat draf **tidak terjangkau**.
1. Domain baru terbit lebih dulu dan alamat lama tetap berjalan normal. Tambahkan pengumuman serta Ekspor Semua Draf di alamat lama.
2. Alamat lama diganti build kecil: canonical ke domain baru, dan skrip yang memeriksa draf di IndexedDB dan `praktisin.draf.*`.
3. Tidak ada draf: alihkan ke halaman yang sama di domain baru. Ada draf: tampilkan "Pindahkan Draf", jangan alihkan otomatis.
4. Pindahkan lewat `window.open` dan `postMessage` dengan `targetOrigin` tepat; penerima memeriksa `event.origin` dan setiap draf lewat `checkState`, membuat id baru, lalu membalas jumlah yang tersimpan. Draf lama tidak dihapus.
5. Cadangan bila popup diblokir: ekspor semua draf ke satu file dan impor di domain baru.
6. Pertahankan alamat lama minimal 12 bulan. Pengalihannya lewat HTML karena header dan status GitHub Pages tidak bisa kita atur.

Ditolak: iframe tersembunyi. Browser memisahkan penyimpanan iframe lintas situs, sehingga draf lama tidak terlihat (DUGAAN, tidak diuji).

### 6.3 Risiko regresi terhadap Document Generator
| Risiko | Peluang | Pencegahan |
| --- | --- | --- |
| Pemisahan provider merusak unduh, Urungkan, atau peringatan keluar | rendah, 118 E2E lolos di prototipe | tugas tersendiri, tanpa fitur lain |
| `DownloadProvider` terpasang ulang saat pindah `(site)` ke `/buat` | rendah; dialog sukses ditutup sebelum pindah | E2E: unduh dari hero, lalu Edit Dokumen |
| Draf belum disimpan saat pindah ke `/tools/` | sedang; `beforeunload` di `LeaveGuard` tidak terpasang di sana | E2E: ubah invoice, buka tool, kembali; pertahankan `beforeunload` ringan di layout akar |
| Hasil pencarian dokumen berubah | sedang | uji urutan hasil dokumen yang ada sebelum dan sesudah |
| Sertifikat massal mengubah mesin | rendah bila hanya memakai `layout` dan `renderPdfBuffer` | `parity.test.ts` dan `luapan.test.ts` tetap hijau |
| Uji jumlah halaman (`site.spec.ts:59-60`) | pasti berubah | tambah `TOOL_SLUGS` ke hitungan, jangan melonggarkan |

## 7. Tugas berurutan
Perkiraan jam kerja satu orang, termasuk uji dan perbaikan. Tiap tugas maksimal 3 jam. Setelah setiap tool: rilis dulu, baru lanjut.

| Paket | Tugas berurutan (jam) | Jam |
| --- | --- | --- |
| **F** **Fondasi** | F1 Pisahkan `DocProviders`, uji anggaran 215 KB, uji draf saat ke `/tools/` (2)<br>F2 `ToolDef`, registry, `toolCrumbs`, uji unit (2)<br>F3 `/tools/` dan `/tools/[slug]/`: metadata, HTML awal, panduan, sitemap (3)<br>F4 Tautan Navbar dan kaki halaman, pencarian gabungan, bagian beranda (3)<br>F5 `lib/export/share.ts`, `guard` menolak POST, `TOOL_SLUGS` (2)<br>F6 Teks Privasi dan Syarat; naikkan `pdfjs-dist` untuk uji (2) | **14** |
| **A** **Terbilang Rupiah** | A1 Pembaca angka, sen, pilihan huruf, uji unit (2)<br>A2 Halaman, salin, tautan ke kuitansi, panduan, E2E (2) | **4** |
| **B** **Link WhatsApp** | B1 Normalisasi nomor dan uji unit (2)<br>B2 Halaman, salin, buka, panduan, E2E (2,5) | **4,5** |
| **C** **QR Code** | C1 Matriks, SVG, isi link, teks, WhatsApp, WiFi (3)<br>C2 Empat tab, warna dengan cek kontras, logo (3)<br>C3 Unduh PNG dan SVG, uji baca ulang dengan ZXing dan jsQR (2,5)<br>C4 Panduan, E2E, aksesibilitas tab (2) | **10,5** |
| **D** **Gambar ke PDF** | D1 `FileDrop`, `FileList`, cek jenis dari isi (3)<br>D2 Worker: EXIF, perkecil, PDF, progres, batal (3)<br>D3 Urutan, ukuran kertas, margin, `ResultPanel` (3)<br>D4 File contoh, E2E, panduan (2,5) | **11,5** |
| **E** **Gabung PDF** | E1 Worker, sandi, 0 halaman, batas waktu (3)<br>E2 Halaman, sandi per file, peringatan formulir (2,5)<br>E3 File contoh rusak dan bersandi, uji unit dan E2E (3)<br>E4 Panduan, titipan dari dokumen (`transfer.ts`) (1,5) | **10** |
| **G** **Sertifikat massal** | G1 Baca CSV dan Excel, pengodean, bom ZIP (3)<br>G2 Pemetaan kolom dan pratinjau 5 baris (3)<br>G3 Validasi per baris (T-03, T-04), daftar galat (3)<br>G4 Worker satu PDF, progres, batal (3)<br>G5 ZIP bertahap, nama file, perkiraan ukuran (2,5)<br>G6 Pilih template, data tetap, logo diperkecil (3)<br>G7 Pratinjau sertifikat pertama, terpanjang, dan pilihan (1)<br>G8 Uji 10, 100, 500 nama dan E2E (3)<br>G9 Panduan dan tautan dua arah (1,5) | **23** |
| | **Total** | **77,5** |

Dengan 7 sampai 10 jam per minggu: sekitar 8 sampai 11 minggu. Pindah hosting tidak termasuk; perkiraan kasar 10 sampai 14 jam.

### Strategi uji
- **Terbilang, WhatsApp:** unit dengan tabel masukan dan hasil, termasuk yang salah; E2E isi, salin, keyboard.
- **QR:** unit isi, versi, kontras, baca ulang matriks; E2E unduh PNG lalu baca ulang dengan ZXing.
- **Gambar ke PDF:** unit jenis file dan ukuran; E2E EXIF 6, PNG transparan, batal, arah halaman hasil.
- **Gabung PDF:** unit file rusak, sandi, 0 halaman; E2E dua file, ubah urutan, jumlah halaman.
- **Sertifikat massal:** unit CSV dan xlsx dari 5.3, nama ganda, huruf asing; E2E 10 nama satu PDF dan ZIP.
- **File contoh:** dibuat oleh skrip di repo (seperti `png()` di `helpers.ts`), sehingga bebas masalah lisensi. PDF bersandi dibuat sekali dan disimpan sebagai fixture kecil di bawah 200 KB. Tanpa foto atau data orang sungguhan.
- **Memori:** tidak di CI, karena RSS berubah-ubah. Jalankan skrip manual sebelum rilis: 20 foto, 50 MB PDF, dan 500 nama.
- **Dampak CI (DUGAAN):** tambah 25 sampai 35 E2E pendek, sekitar 20 sampai 40 detik dari 72 detik lokal sekarang. Batas job 30 menit masih longgar. Uji 500 nama cukup satu PDF (1 sampai 2 detik lokal); ZIP cukup 10 nama.

## 8. Yang tidak bisa diuji dan pertanyaan
### Tidak bisa diuji
- HP Android dan iPhone sungguhan: memori, kecepatan, kamera pembaca QR, menu Bagikan, dan foto HEIC dari galeri iPhone.
- Aplikasi pemindai lain: WhatsApp, Google Lens, dan aplikasi bank.
- Firefox: browser Playwright gagal dijalankan di mesin ini ("Could not find profile folder").
- Cloudflare sungguhan: hanya dokumentasi yang dibaca, tidak ada akun atau deploy.
- PDF nyata dari pemindai, kantor, dan bank; PDF dengan tanda tangan digital.
- Satu pemuatan prototipe di WebKit melewati 30 detik; pengulangan pada halaman yang sama normal dan penyebabnya tidak ditemukan.

### Pertanyaan untuk pemilik proyek
1. HP apa yang tersedia untuk uji manual? Batas foto dan ZIP perlu dibuktikan di sana sebelum rilis tool D dan G.
2. PDF yang hanya dibatasi pemiliknya (tanpa sandi buka) bisa dibuka library. Ditolak, atau diizinkan setelah pernyataan hak?
3. Apakah sertifikat massal perlu kolom selain nama dan nomor, misalnya "sebagai" atau keterangan per orang?
4. Kapan domain sendiri dipakai? Makin cepat pindah, makin sedikit draf yang harus dipindahkan.
5. Apakah analytics atau iklan memang direncanakan? Bila ya, aturan "tanpa pihak ketiga" harus diputuskan lebih dulu.

### Sumber resmi
- Cloudflare: [Static Assets](https://developers.cloudflare.com/workers/static-assets/), [headers](https://developers.cloudflare.com/workers/static-assets/headers/), [HTML](https://developers.cloudflare.com/workers/static-assets/routing/advanced/html-handling/), [biaya](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [batas](https://developers.cloudflare.com/workers/platform/limits/), [rollback](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/), [version skew](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/). Google: [aplikasi](https://developers.google.com/search/docs/appearance/structured-data/software-app), [perubahan FAQ](https://developers.google.com/search/updates). SheetJS: [pemasangan](https://docs.sheetjs.com/docs/getting-started/installation/frameworks/), [CVE-2023-30533](https://cdn.sheetjs.com/advisories/CVE-2023-30533.html), [CVE-2024-22363](https://cdn.sheetjs.com/advisories/CVE-2024-22363.html). pdf.js: [GHSA-hq66-cqwq-w95j](https://github.com/advisories/GHSA-hq66-cqwq-w95j)
