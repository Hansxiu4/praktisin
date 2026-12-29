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
- Teks panjang: di modul dokumen jangan memakai `d.fit`, `d.text`, atau `par({ max })` untuk isian pengguna yang lebarnya
  terbatas (mesin tetap menggambar walau tidak muat). Pakai `kit.ts`: `pas`/`tulis`/`muat` (satu baris seperti rancangan, lalu
  dibungkus, lalu dikecilkan sampai 7,5 pt; tidak pernah memotong), `kolomAngka` (nominal tidak terbelah), `tanggalSurat`
  (tempat-tanggal pindah baris hanya bila tidak muat), dan `signExtra` (tambahkan ke `d.need` sebelum `sign`). Isian yang
  sudah muat wajib identik dengan prototipe. `tests/unit/luapan.ts` memeriksa semua dokumen, template, kertas, dan font sampai
  `max` formulir; pengecualiannya hanya di `KECUALI`, satu per satu dengan alasan.
- `lib/documents/sample.ts`: deteksi kolom yang masih data contoh per kolom (`sampleFields`, `sampleKeys`,
  `sampleRows`), bukan dari flag `DocState.sample`. Saat `sample` true: kolom tak kosong yang sama dengan `D.sample`,
  kecuali `NETRAL` (cur, discType, disc, taxOn, taxName, tax, fee, feeName, title, method, payNote, notes, terms,
  valid, attach, close); kolom baru otomatis ikut diperiksa, jadi tambahkan ke `NETRAL` bila nilainya umum. Label kolom
  yang sama di beberapa bagian diberi nama bagiannya, mis. "Alamat (Informasi pelanggan)". Saat
  `sample` false: hanya `FIKTIF` (logo, identitas, kontak, rekening) terhadap contoh semua dokumen. Dipakai oleh
  dialog "Masih ada data contoh" di `download()` (semua format dan Bagikan), banner editor, `carry`, dan
  `nextDocument`. Nomor berikutnya: `nextNumber` di `lib/actions.ts` (abaikan tahun/tanggal). Uji E2E yang
  mengunduh data contoh wajib memakai `keepSample(page)` dari `helpers.ts`.
- `lib/store.ts`: `DocState` per dokumen (satu dokumen aktif per jenis, plus `draft`/`draftAt`: id dan versi draf yang
  sedang dibuka). Tanpa React. Draf terakhir dimuat asinkron saat `getState` pertama di browser (`whenReady`, `isReady`);
  data yang datang terlambat tidak pernah menimpa keadaan yang sudah `touched` (editor dan hero). Editor menampilkan
  kerangka paling lama 600 ms. Template yang dipilih sebelum draf selesai dimuat dicatat lewat `pickEarly`.
- `lib/drafts/`: banyak draf per jenis di IndexedDB (`db.ts`: basis data `praktisin` v1, store `drafts` keyPath `id`, store
  `meta` untuk nisan; tanpa dependensi). `index.ts`: `DraftRecord` {id, doc, name, createdAt, updatedAt, state v1},
  `listDrafts`, `createDraft`, `updateDraft` (nama buatan pengguna dipertahankan), `deleteDraft`/`undoDelete`,
  `wipeDrafts`, `activeDraft` (`praktisin.aktif.<doc>`). State dibaca dengan `repairState` (`lib/export/draft.ts`):
  tpl/paper/font/accent/logoSize/kunci show yang tidak dikenal diganti bawaan di memori (`notice` bila tpl, paper, atau
  font); rusak hanya bila bukan objek, data bukan objek, kolom daftar/baris bukan objek, gambar tidak aman, atau tata
  letak gagal. Draf rusak tampil di Draf Saya (Unduh Data Mentah, Hapus), tidak pernah dihapus otomatis. Impor file
  tetap memakai `checkState` yang ketat. Pemberitahuan (rusak, tampilan diganti, draf tidak dibuka karena pengguna sudah
  mengetik, migrasi gagal sekali per sesi tab lewat `praktisin.migrasi.diberitahu`) ada di `components/DraftNotices.tsx`. Galat penyimpanan menjadi
  `StorageError` berbahasa Indonesia; "tersimpan" hanya setelah transaksi selesai. Uji unit memakai backend memori
  (`setBackend`).
- Migrasi: setiap `praktisin.draf.<doc>` (format lama) disalin ke id tetap `legacy-<doc>` lewat `adopt` atomik (hanya bila
  id belum ada dan tidak ada nisan), dibaca ulang, lalu `praktisin.migrasi = 1`. Aman diulang dan di dua tab. Kunci lama
  TIDAK dihapus, kecuali oleh Hapus Semua Draf atau saat draf `legacy-<doc>` dihapus (beri nisan). Bila IndexedDB tidak
  tersedia, editor tetap membaca kunci lama dan simpan menampilkan pesan.
- Simpan (`components/useSaveDraft.ts`, dipakai tombol, Ctrl/Cmd+S, menu draf, dialog keluar): tanpa id membuat draf baru;
  dengan id memperbarui, tetapi bertanya bila draf diubah dari tab lain (`updatedAt` beda) atau kolom pembeda beda dari
  versi tersimpan (`distinctFields` di `registry.ts`: lamaran co+pos, cv name+pos, sertifikat no+name, lainnya no; dokumen
  baru otomatis memakai no bila ada). Buat Dokumen Baru, Kosongkan, Isi Data Contoh, Impor, dan `carry` melepas id (keadaan baru dari `fresh`);
  Urungkan mengembalikannya. Halaman `/draf/` (`DraftList.tsx`, noindex, tidak di sitemap). `app/error.tsx` pengaman.
- `lib/export/`: unduhan selain PDF. `raster.ts` membuat PNG/JPG dari `renderSvg` per halaman (font disisipkan
  sebagai `@font-face` data URI, digambar ke canvas; banyak halaman jadi ZIP lewat `fflate` yang dimuat lazy).
  `bytes.ts`: ukuran piksel (pt ÷ 72 × dpi, batas 16 juta piksel), pHYs PNG, dpi JFIF. `draft.ts`: file cadangan
  `.praktisin.json` (validasi Zod, batas 15 MB). `formats.ts`: pilihan format dan format terakhir
  (`praktisin.format.<id>`). Jangan memakai html2canvas atau tangkapan layar DOM.
- `lib/actions.ts`: salin data ke dokumen terkait (`carryState`, murni), dokumen berikutnya, kosongkan, pilih template.
  `nextDocument`, `carryState`, dan Gandakan menerima nomor terpakai dari `usedNumbers(doc)` (`lib/drafts`) dan melewatinya
  dengan `freeNumber`; bila draf tidak terbaca himpunannya kosong. Nomor yang diketik pengguna tidak pernah diubah.
  Dokumen terkait (`SuccessModal.tsx`): tujuan kosong diisi; tujuan yang sudah berisi tidak ditimpa, tetapi diganti
  dokumen BARU dari `nextDocument` tujuan tanpa id draf (Urungkan mengembalikan keadaan dan id draf); tujuan belum
  disimpan ditanya dulu; asal tanpa data asli membuka tujuan apa adanya. Asal tidak pernah diubah.
- `components/DocumentEditor.tsx`: editor. `editor/*` berisi kolom, angka, item, ringkasan, unggah, kustomisasi.
  `EditorSkeleton` (HTML statis dan saat menunggu draf) memakai `EditorIntro` yang sama dengan editor: breadcrumb, satu H1, lead.
  Kerangka tanpa tombol atau kolom, dan tingginya satu layar (`.ed.wait`) agar panduan di bawahnya tidak bergeser.
  Tujuan fokus di `ItemEditor` dan `DocumentEditor` (`focusTo`) disimpan sebagai state, bukan ref, agar ikut commit yang sama dengan barisnya.
- `lib/documents/guides.ts` (`guideOf`): title, description, dan panduan per dokumen (200 sampai 350 kata, isi berbeda, hanya
  fitur yang ada, tanpa klaim hukum/pajak/meterai). Dirender `components/DocumentGuide.tsx` (komponen server, di luar
  Suspense). Jangan mengimpor `guides.ts` dari komponen klien: isinya akan masuk JavaScript. Breadcrumb dan BreadcrumbList
  berasal dari `docCrumbs` (`registry.ts`).
- `components/HeroSection.tsx`: mini editor invoice di beranda, memakai keadaan invoice yang sama dengan editor.
- `components/DownloadProvider.tsx`: validasi lalu buat PDF/PNG/JPG, unduh atau bagikan (`navigator.share`);
  `SuccessModal.tsx`: dialog setelah berkas dibuat (format, ukuran, halaman, Unduh Ulang format yang sama).
- `components/DownloadMenu.tsx`: tombol utama "Unduh PDF" + tombol panah "Pilihan format unduhan";
  `DraftMenu.tsx`: Simpan sebagai Draf Baru, Draf Saya, Ekspor/Impor Draf di samping Simpan Draf; `MenuButton.tsx`: menu WAI-ARIA (lembar bawah di HP).

- Tools (`/tools/<slug>/`), terpisah dari dokumen:
  - `lib/tools/registry.ts`: `ToolDef`, `TOOLS` (metadata saja, hanya `import type`), `toolsPublic` (minimal `MIN_PUBLIC` = 3
    tool: baru saat itu tautan "Tools" di navbar, menu HP, beranda, dan kaki halaman tampil serta `/tools/` diindeks dan masuk
    sitemap; di bawah itu `/tools/` noindex). Halaman tiap tool selalu masuk sitemap. Jangan mendaftarkan tool yang belum ada.
  - `components/tools/ToolView.tsx`: peta id ke komponen lewat `dynamic()` (tetap dirender ke HTML). `lib/tools/guides.ts`: metadata,
    lead, dan panduan, hanya untuk komponen server. `GuideView.tsx` dipakai bersama `DocumentGuide` dan `ToolGuide`.
  - `lib/tools/<slug>/`: fungsi murni. Terbilang: `baca.ts` (titik = ribuan, koma = sen; yang ambigu ditolak dengan contoh, tidak
    pernah ditebak) dan `tulis.ts` (memakai `terbilang()` mesin apa adanya).
  - `lib/tools/whatsapp/`: `nomor.ts` (`bacaNomor`: 08, +62, 62, 620 menjadi 62...; awalan 8 ditanya, bukan ditebak) dan `link.ts`
    (link wa.me, batas pesan, *tebal*). Dipakai juga oleh QR.
  - `lib/tools/qr/`: `isi.ts` (link, WiFi, batas byte UTF-8), `warna.ts` (kontras), `logo.ts` (jenis dari isi file), `gambar.ts`
    (matriks `uqr` dan SVG buatan sendiri), `keluaran.ts` (PNG, PDF, logo di browser; `jspdf` hanya lewat `import()`). Batas
    keamanan pemindaian (margin 4 modul, kontras 4,5, koreksi M 300 byte, atau H 100 byte dan logo 20%) dijaga di `gambar.ts`:
    jangan dilonggarkan tanpa membaca ulang hasilnya di `tests/e2e/qr.spec.ts` (ZXing, wasm lokal, hanya untuk uji).
  - `lib/tools/titipan.ts`: memindahkan isian antartool lewat memori, sekali ambil. Jangan lewat URL atau penyimpanan browser.
  - `lib/tools/gambar/`: PNG ke JPG, JPG ke PNG, dan Gambar ke PDF. Janjinya: resolusi tidak pernah berubah dan gambar tidak dikompres
    ulang bila tidak perlu. `jenis.ts` (jenis dari isi file, pesan penolakan), `jpg.ts` dan `png.ts` dan `webp.ts` (struktur, buang metadata
    tanpa menyentuh data gambar), `exif.ts` (orientasi diterapkan sendiri lewat matriks, bukan oleh browser), `icc.ts`, `batas.ts` (sama
    dengan `accept` di registry), `periksa.ts` (50 MP dihitung dari header), `pdf.ts` (JPG dan PNG tanpa alfa masuk apa adanya;
    `@cantoo/pdf-lib` hanya penulis objek, jangan memakai `embedJpg`/`embedPng`: profil warna dan 16 bit hilang), `proses.ts` (canvas;
    canvas kosong atau tidak sanggup menjadi galat file, tidak pernah diperkecil), `gambar.worker.ts`, dan `klien.ts` (`Pekerja`: Batal
    = `terminate`; tanpa OffscreenCanvas proses yang sama berjalan di halaman).
  - HEIC ke JPG (`heic.ts`, `sumber.ts`, `libheif.ts`): header dibaca sendiri; pembuka bawaan browser dicoba dulu pada salinan yang
    putarannya dinetralkan (`netral`), jadi orientasi diterapkan tepat sekali; bila gagal, ukurannya salah, atau fotonya dicerminkan/dipotong,
    libheif membuka file aslinya. libheif (LGPL-3.0) dan `.wasm`-nya terbit apa adanya; `public/licenses/LGPL-libheif.txt` wajib ikut.
    `GalatFile.pindah` memberi tombol pindah ke tool yang tepat (`PindahTool`). Contoh HEIC dibuat `tests/contoh/heic/buat.swift` (macOS).
  - DNG ke JPG (`dng.ts`, `gambarDng` di `sumber.ts`): flashraw dikunci persis, `init({ threads: false })`; varian JPEG XL dimuat flashraw sendiri
    bila perlu. `next.config.ts` mengarahkannya ke pintu masuk browser. `pratinjauPenuh` menentukan "Pakai warna kamera" (JPG kamera apa adanya
    bila tegak). Batasnya `BATAS_DNG`; satu foto 48 MP memuncak sekitar 1 GB. DNG contoh: `tests/contoh/dng.ts`.
  - Kompres Gambar: `target.ts` (isian target, 1 KB = 1.000 byte; satu-satunya yang dimuat halaman), `kompres.ts` (pencarian kualitas, `TERENDAH` 0,5
    tidak boleh diturunkan, saran resolusi yang terbukti mencapai target, orientasi file yang dipertahankan), `png-kecil.ts` (menulis PNG sendiri:
    tanpa `warna` pikselnya sama persis), `kompres-proses.ts`, dan `kanvas.ts` (canvas bersama semua tool gambar). Resolusi hanya berkurang bila `skala`
    diisi, yaitu setelah pengguna menekan tombolnya.
  - Ubah Ukuran Gambar dan Pas Foto: `potong.ts` (hitungan putar, luruskan, potong, dan ukuran; dipakai editor di halaman dan Worker, jadi yang
    terlihat sama dengan hasilnya; tanpa pelurusan pikselnya disalin persis), `pasfoto.ts` (susunan lembar 4R dan A4 dalam cm), `ukur-proses.ts`
    (Worker), dan `components/tools/potong.tsx` (editor potong bersama; gambarnya dari perintah `lihat`). Garis bantu wajah hanya SVG di layar.
    Foto ke CV lewat `titipFoto`/`ambilFoto`, diambil `UploadLogo`.
  - `/tools/`: `ToolDirectory.tsx` (pencarian dan saringan kelompok; semua kartu ada di HTML awal).
  - `lib/tools/gabung/`: Gabung PDF. Halaman disalin sebagai objek PDF, tidak digambar atau dikompres ulang; tampilannya harus sama persis
    (`tests/e2e/gabung.spec.ts` membandingkan piksel). `pdf.ts` (`periksaPdf`, `bukaPdf`, `gabungan`: formulir dan tanda tangan menjadi
    bagian halaman, isian yang tidak pasti terlihat ditolak, tautan antarhalaman diarahkan ulang, lapisan tersembunyi dijaga, skrip
    dibuang, hasil dibuka kembali), `sandi.ts` (membedakan sandi pembuka dari sandi pemilik; PDF yang dibatasi pemiliknya ditolak, jangan
    dibuka), `halaman.ts` (rentang), `jenis.ts`, `nama.ts`, `sidik.ts`. PDF bersandi disalin ke memori tanpa kunci; `buangKunci` membuang
    tabel xref lama yang menunjuk `/Encrypt`. Fixture bersandi dibuat `tests/contoh/sandi/buat.py` (qpdf), PDF lain `tests/contoh/pdf.ts`.
  - `lib/tools/atur/`: Atur PDF dan PDF ke Gambar. `halaman.ts` (susunan, riwayat, pembagian; murni), `pdf.ts` (Worker; menyalin lewat `gabungan`),
    `penampil.ts` (pdf.js, hanya untuk layar dan gambar; satu-satunya yang boleh memuatnya) dan `ke-gambar.ts` (dpi, batas 50 MP, halaman yang
    gambarnya gagal dibuka selalu diberi peringatan: pdf.js melewatkannya tanpa galat). Data pdf.js disalin `scripts/pdfjs.mjs` ke
    `public/pdfjs/<versi>/` sebelum dev dan build (tidak di git). Skrip PDF tidak pernah dijalankan; quickjs tidak ikut disalin.
    Komponen bersama tool satu PDF: `components/tools/pdf.tsx` (`useSatuPdf`, `PilihPdf`, `usePenampil`, `Lukisan`, `DaftarHasil`).
  - `lib/tools/nomor/`: Nomor dan Watermark PDF. `teks.ts` (murni, dimuat halaman), `cap.ts` (Worker; letak dihitung menurut halaman yang terlihat lewat
    `tampak`, isi asli dibungkus menjadi satu objek). Pratinjau memakai `capPdf` yang sama pada satu halaman (`letak`).
  - Kunci PDF: `lib/tools/gabung/kunci.ts` (AES-256 revisi 6 saja; hasil dibuka kembali tanpa sandi, dengan sandi salah, dan dengan yang benar) dan
    `sandi-baru.ts`. `lepasSandi` hanya menyerahkan salinan yang sudah dibuka `periksaPdf`, sesudah dipastikan tanpa sisa enkripsi. Pemeriksaannya memakai `utuh`: dokumen tidak disalin per halaman, jadi formulir tetap bisa diisi.
  - `lib/tools/kecil/`: Kompres PDF. `pdf.ts` hanya mengganti objek gambar (JPG dan titik mentah 8 bit, RGB atau abu-abu) lewat canvas; isi halaman tidak
    pernah ditulis ulang, jadi teks tetap teks. `ukuran.ts` membaca ukuran tampil gambar dari isi halaman, `aliran.ts` membuka data berikut Predictor
    (pdf-lib tidak menerapkannya: pakai `uraikan`, bukan `decodePDFRawStream`). Yang tidak pasti aman dibiarkan; hasil yang tidak lebih kecil dibuang.
  - `lib/tools/massal/`: Sertifikat Massal. `tabel.ts` (tebakan kolom, dimuat halaman), `baca.ts` (Worker; CSV lewat papaparse, Excel lewat read-excel-file
    sesudah ZIP-nya disusun ulang oleh `ambilZip` dan luas lembarnya diperiksa; paket `xlsx` dilarang), `susun.ts` (periksa semua baris; memuat registry, jadi
    hanya lewat `import()`), `buat.ts` (Worker; `layout` dan `renderPdfBuffer` yang sama dengan editor). Huruf yang tidak ada di font dilaporkan, tidak
    pernah dibuang. Isian selain kolom per orang berasal dari keadaan editor `sertifikat` di store. Daftar hidup di memori selama tab terbuka.
  - `lib/tools/zip/`: `zip.ts` membaca direktori pusat sendiri; batas bom ada di `BATAS_ISI`, dan isi dibuka per potongan kecil (`SUAP`) sampai ukuran
    yang tercatat. CRC dicocokkan sebelum file diserahkan. `nama.ts`: jalur dibersihkan, program dan makro ditandai. ZIP contoh: `tests/contoh/zip.ts`.
  - `lib/tools/video/utuh.ts` menelusuri kotak MP4/MOV dan elemen WebM: yang melewati akhir file berarti terpotong (pembaca video melewatinya
    tanpa galat). Panjang menurut header juga dibandingkan. `tests/unit/terpotong.test.ts` memeriksa semua jenis file tool; tambahkan jenis baru di sana.
  - `lib/tools/video/`: Kompres Video, Potong Video, Ambil Audio. Di Worker lewat WebCodecs dan Mediabunny (dikunci persis; ffmpeg.wasm dilarang).
    `proses.ts` (`periksa`, `kompres`, `potong`, `audio`; hanya diimpor Worker), `penampung.ts` (hasil bertahap menjadi potongan Blob, tanpa
    penyimpanan situs), `klien.ts` (`PekerjaVideo`: Worker baru tiap pekerjaan, Batal = `terminate`), `mutu.ts` (laju bit, perkiraan, target),
    `batas.ts` (batas komputer dan HP), `dukungan.ts` (diperiksa sebelum memilih file), `waktu.ts`. Resolusi hanya berkurang bila dipilih;
    HDR ditolak untuk kompres ulang; hasil tidak pernah melebihi target; hasil yang tidak lebih kecil diganti file asli; setiap hasil dibuka
    kembali. Potong Cepat dimulai di frame kunci yang sudah ditampilkan. Encoder AAC cadangan (FFmpeg, LGPL; `public/licenses/LGPL-ffmpeg.txt`)
    dimuat hanya bila browser tidak punya. Alias `mediabunny` di `next.config.ts` wajib: tanpa itu Turbopack menggandakan kelasnya dan
    semua video terbaca rusak. Komponen bersamanya `components/tools/video.tsx` (tempat
    pemutar dipesan lewat `--r`, supaya tombol tidak bergeser saat diklik); video contoh dibuat `tests/contoh/video.ts`.
  - `lib/tools/wadah.ts`: `Wadah`, daftar file di luar React. `wadahGabung` hidup selama tab terbuka (hanya memori, kosong saat dimuat
    ulang). Sandi tidak pernah masuk wadah. `SuccessModal` menitipkan PDF lewat `titipPdf`; `sidikPdf` mencegah dokumen yang sama masuk
    dua kali. `Pekerja` menghentikan Gabung PDF yang 60 detik tanpa kemajuan dan menyebut nama filenya.
  - `components/tools/berkas.tsx`: `usePekerja`, `useBerkas`, `useKerja`, `FileDrop`, `FileList`, `Progress`, `ResultPanel` (kelas CSS `bk-*`)
    untuk semua tool yang menerima file. File berpindah antartool lewat `titipBerkas`/`ambilBerkas` di `titipan.ts`.
  - `components/tools/bersama.tsx`: `useSalin`, `SalinManual`, `useTenang`, `Isian`. Kolom teks tool yang nilainya di state wajib memakai `Isian`, bukan
    `<input value>`: di Safari ketikan hilang bila tampilan diperbarui tepat saat mengetik (diuji di `ukuran.spec.ts`). Isian dibaca dari DOM lewat `onInput`, bukan
    `onChange` (React melewatkan `onChange` sesudah `setRangeText`).
- `components/DocProviders.tsx` (DownloadProvider, LeaveGuard, DraftNotices) dipasang di layout `(site)` dan `buat`, **bukan** di
  layout akar atau `tools`. Peringatan tutup tab ada di `UnloadGuard` (layout akar) lewat `lib/unsaved.ts`, yang diisi `store.ts`.
- Toast: aturan daftarnya di `lib/toast.ts` (pesan sama diperbarui di tempat; pesan dengan tombol tidak pernah tergusur, tetapi ditutup saat
  halaman asalnya ditinggalkan, `diHalaman`). Pesan yang dibuat sesaat sebelum pindah halaman wajib menyebut halaman tujuannya di argumen `di`.
- Kaki halaman menampilkan 4 tool pertama dan beranda 6 (urutan `ALL_TOOLS`: yang paling umum di depan); `/tools/` memuat semuanya per kelompok (`toolGroups`).
- Pencarian: `lib/search.ts` murni (`rank`, `suggest`); entri dokumen dan tools dibuat `lib/search-index.ts` di server dan diteruskan
  sebagai prop oleh `SiteNav` dan beranda. Navbar dan `DocumentSearch` tidak boleh mengimpor registry dokumen.
- `lib/export/share.ts`: `canShareFiles`, `shareFiles` (menu berbagi perangkat).

## Perintah (di `web/`)

```bash
npm run dev            # pengembangan, http://localhost:3000
npm run lint           # harus 0 galat, 0 peringatan
npm run typecheck
npm test               # Vitest
npm run build          # ekspor statis ke out/
npm run test:e2e       # Playwright pada out/ (port 4173); selalu build dulu
npx playwright test -c playwright.webkit.config.ts   # tool gambar, video, dan Gabung PDF di WebKit (tidak di CI)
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
- Jangan melewati, menghapus, atau melonggarkan uji. Uji E2E memakai `guard(page)`: galat konsol,
  permintaan ke domain luar, atau pengiriman data (POST, PUT, `sendBeacon`) ke mana pun membuat uji gagal.
- Uji yang berulang untuk semua halaman dibuat satu uji per halaman (`for (const p of ALL) test(...)`), bukan satu uji yang
  membuka semua halaman: waktunya bertambah setiap kali halaman atau tool ditambahkan. Uji yang melewati 30 detik di CI harus
  dibagi (batasnya 60 detik); jangan menaikkan batas waktunya.
- Unduhan PDF tetap format dan tombol utama; validasi berjalan sebelum format apa pun diunduh atau dibagikan.
- Perilaku yang wajib tetap: pratinjau langsung, posisi kursor di kolom angka (`editor/inputs.tsx`),
  Urungkan (hapus item, atur ulang), draf, hero berbagi data invoice, ganti template tanpa kehilangan data.
- Draf: jangan pernah menimpa draf lain tanpa bertanya, jangan menghapus kunci `praktisin.draf.*` di luar dua pengecualian
  di atas, dan jangan menulis teks "tersimpan" sebelum transaksi IndexedDB selesai. Uji E2E membaca draf lewat
  `savedDrafts(page)` dari `helpers.ts`; uji draf ada di `tests/e2e/draf.spec.ts` dan `tests/unit/drafts.test.ts`.
  Teks Privasi dan Cookie menyebut semua kunci penyimpanan; perbarui bila menambah kunci baru.
- Halaman tool: JavaScript awal maksimal 215 KB gzip dan tanpa registry, mesin, atau store dokumen (`tests/e2e/tools.spec.ts`; satu-satunya
  pengecualian `lib/engine/format.ts`). Isian tool tidak dikirim, disimpan, atau masuk URL: jangan memakai `<form>` atau `name` pada isian.
- Tidak ada permintaan ke pihak ketiga (font dan pustaka di-bundle).
- Situs bisa berjalan di subpath (`NEXT_PUBLIC_BASE_PATH`, mis. `/praktisin` di GitHub Pages). `<Link>` dan
  `router.push` menambahkan basePath sendiri; jalur lain (`history.*`, `fetch`, `@font-face`, manifest) memakai
  `BASE_PATH` dari `lib/site.ts`, font dokumen lewat `fontUrl`. Di uji E2E, buka halaman dengan `at('/jalur/')`
  dari `helpers.ts`, lalu uji juga build subpath: `NEXT_PUBLIC_BASE_PATH=/praktisin npm run build` dan
  `NEXT_PUBLIC_BASE_PATH=/praktisin npm run test:e2e` (`NEXT_PUBLIC_SITE_URL` harus sama di keduanya).
- Font `lora` dan `playfair` adalah subset turunan bernama **Praktisin Serif** dan **Praktisin Display** (Reserved
  Font Name OFL). Kuncinya tetap ID data (draf lama); nama asli tidak boleh muncul di tabel `name` (selain hak cipta),
  di PDF (`pdfFontName`), atau di label. Lihat `THIRD_PARTY_NOTICES.md` dan `tests/unit/fonts.test.ts`.
- Gambar pratinjau tautan: `app/og.png/route.tsx` (berkas `/og.png`); metadata halaman memakai `og()` dari `lib/site.ts`
  agar gambar tetap ada saat halaman mengganti `openGraph`.
- CI: `.github/workflows/deploy.yml` berjalan pada push ke branch mana pun: lint, typecheck, Vitest, build, lalu E2E
  Chromium dalam 4 bagian paralel (job `e2e`, `--shard`) pada `out/` yang sama dengan yang diterbitkan (subpath dan
  `NEXT_PUBLIC_SITE_URL` asli). Job deploy hanya di `main` dan hanya bila semua bagian lolos. Tanpa `retries`: uji yang tidak stabil diperbaiki akarnya. Laporan Playwright
  tersimpan sebagai artifact bila E2E gagal.
- Saat `CI` diisi, `next.config.ts` menggagalkan build bila `NEXT_PUBLIC_SITE_URL` kosong, bukan https, atau memuat
  localhost (`tests/unit/alamat.test.ts`). Build lokal tidak diperiksa.
- Setelah mengubah dependensi, perbarui `web/public/licenses/THIRD_PARTY_LICENSES.txt` dengan `node scripts/licenses.mjs`.

## Standar tool file

Berlaku untuk semua tool yang menerima file dan setiap pekerjaan sesudahnya.

1. **Kerja**: jenis file ditentukan dari isinya; satu file bermasalah tidak menggagalkan yang lain; proses di Worker dengan progres dan
   Batal; hasil diperiksa sebelum dinyatakan berhasil; memori habis memberi pesan jelas dan daftar file tetap ada.
2. **Privasi**: file tidak dikirim atau disimpan; tanpa layanan, CDN, atau API luar; lokasi GPS dan info perangkat dibuang dari hasil; teks
   Privasi dan Syarat diperbarui.
3. **Kejujuran**: jangan menulis "tanpa penurunan kualitas" untuk hasil yang dikompres ulang; jangan memperkecil resolusi diam-diam; jangan
   menampilkan tool yang belum ada.
4. **Tampilan**: ikuti pola yang ada, berwarna dan tegas, aksen berbeda per tool; rapi di 360, 390, 768, dan 1440 px; target sentuh 44 px;
   bisa dipakai dengan keyboard dan pembaca layar.
5. **Ukuran**: pustaka berat dimuat saat dibutuhkan dari domain sendiri dan mendukung subpath; JavaScript awal halaman tool maksimal 215 KB
   gzip; beranda dan `/buat/*` naik maksimal 3 KB per pekerjaan.
6. **SEO**: panduan 200 sampai 350 kata yang berbeda, tautan terkait dua arah, tanpa angka, ulasan, atau perbandingan karangan.
7. **Uji**: tulis yang gagal lebih dulu; file contoh dibuat skrip; unit, E2E, axe, tanpa JavaScript, tanpa POST atau domain lain, dan WebKit
   untuk uji baru; stabil dengan `--repeat-each=20`; tidak ada uji di atas 30 detik di CI. Pemilih file lewat keyboard memakai `pemilihFile`.
   `rusak.spec.ts` memberi file terpotong, kosong, palsu, dan bersandi ke setiap tool file; jenis file baru perlu contoh di `utuh()`.
8. **Lolos**: lint, typecheck, unit, build, E2E di root dan subpath (`NEXT_PUBLIC_BASE_PATH=/praktisin`,
   `NEXT_PUBLIC_SITE_URL=https://hansxiu4.github.io/praktisin`), build terakhir tanpa subpath, `npm audit --omit=dev` 0 celah, jumlah uji
   tidak turun, workflow branch hijau, lisensi diperbarui dengan `node scripts/licenses.mjs`.
9. **Larangan**: jangan merge atau push ke `main`, force push, deploy, melonggarkan atau melewati uji, menambah retry, menyentuh
   `docs/AUDIT.md`, mengubah `lib/engine` atau format draf, atau menulis rahasia, data pribadi, dan strategi bisnis di repo publik ini.
10. **Berkas uji asli** ada di `~/praktisin-uji`. Pakai bila ada, jangan pernah di-commit, dan jangan menyebut isinya di laporan.
11. **Laporan** maksimal 40 baris: status dan nama uji, angka asli tiap perintah, waktu dan memori, JavaScript awal, uji lama yang diubah dan
    alasannya, keputusan yang diambil sendiri, yang belum terbukti di HP, risiko, dan hash commit lengkap.

## Menambah dokumen baru

1. Buat `web/src/lib/documents/<nama>.ts` yang mengekspor `DocDef` (contoh: `kuitansi.ts`): `id`, `slug`,
   `live`, `cat`, `icon` (nama di `IconName` dan `components/Icon.tsx`), `rel`, `paper`, `show`, `tpls`
   (pakai `tpl()`), `form` (pakai `f()`, `fBiz()`, `fCust()`, `fItems()`), `sample`, `file`, `layout(d, st)`.
2. Susun `layout` hanya dengan API `Doc` dan blok di `kit.ts`; jangan mengubah `lib/engine`.
3. Daftarkan di `ALL_DOCS` (`registry.ts`). Bila lanskap, tambahkan ke `isLand`. Halaman `/buat/<slug>/`,
   sitemap, direktori, dan galeri terbentuk otomatis.
4. Tulis panduannya di `GUIDES` (`lib/documents/guides.ts`). Tanpa panduan, `tests/unit/guides.test.ts` dan build gagal.
5. Uji: tambahkan slug ke `SLUGS` di `web/tests/e2e/helpers.ts` (uji unduh PDF, PNG, dan JPG) dan uji unit tata letaknya.
   `tests/unit/parity.test.ts` membandingkan dengan 9 dokumen prototipe; dokumen baru tidak ada di
   prototipe, jadi batasi perbandingan itu pada dokumen prototipe secara eksplisit, jangan dihapus.
6. Jalankan lint, typecheck, `npm test`, build, lalu `npm run test:e2e`.

## Menambah tool baru

1. Tulis fungsi murninya di `web/src/lib/tools/<slug>/` dengan uji unit lebih dulu.
2. Buat komponen klien `web/src/components/tools/<Nama>Tool.tsx`. Aksen memakai `var(--c)`; sediakan tinggi untuk pesan dan hasil agar
   tombol tidak bergeser; umumkan hasil lewat satu `role="status"` setelah pengguna berhenti mengetik.
3. Daftarkan di `ALL_TOOLS` (`lib/tools/registry.ts`), petakan di `VIEWS` (`ToolView.tsx`), dan tulis panduan 200 sampai 350 kata di
   `TOOL_GUIDES`. Halaman, metadata, JSON-LD, sitemap, pencarian, kaki halaman, dan tautan di panduan `rel.docs` terbentuk otomatis.
4. Tambahkan slug ke `TOOL_SLUGS` di `tests/e2e/helpers.ts` (tata letak, axe, metadata, dan anggaran ikut diuji) dan perbarui daftar slug di
   `tests/unit/tools.test.ts`. Halaman `/tools/` sudah publik (minimal 3 tool); uji "mulai 3 tool" di
   `fondasi.spec.ts` memeriksa nama semua tool, jadi tambahkan juga di sana.
5. Perbarui teks Privasi dan Syarat bila cara tool mengolah data berbeda dari yang tertulis.
