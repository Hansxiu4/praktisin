# Pemberitahuan pihak ketiga

Praktisin menyertakan komponen pihak ketiga berikut. Masing-masing tetap di bawah lisensinya sendiri.

## Font (SIL Open Font License 1.1)

Berkas font di `web/public/fonts/doc/`, `web/src/app/fonts/`, `fonts/`, dan `js/fonts-data.js` (prototipe) adalah
subset Latin dari font berikut.

| Nama di Praktisin | Font asal | Hak cipta | Lisensi |
| --- | --- | --- | --- |
| Plus Jakarta Sans | Plus Jakarta Sans 2.071 | Copyright 2020 The Plus Jakarta Sans Project Authors | [OFL-plus-jakarta-sans.txt](web/public/licenses/OFL-plus-jakarta-sans.txt) |
| Inter | Inter 4.001 | Copyright 2016 The Inter Project Authors | [OFL-inter.txt](web/public/licenses/OFL-inter.txt) |
| **Praktisin Serif** | Lora 3.008 (https://github.com/cyrealtype/Lora-Cyrillic) | Copyright 2011 The Lora Project Authors, with Reserved Font Name "Lora" | [OFL-lora.txt](web/public/licenses/OFL-lora.txt) |
| **Praktisin Display** | Playfair Display 1.203 (https://github.com/clauseggers/Playfair-Display) | Copyright 2017 The Playfair Display Project Authors, with Reserved Font Name "Playfair Display" | [OFL-playfair-display.txt](web/public/licenses/OFL-playfair-display.txt) |

OFL mengizinkan font dipakai, disematkan, dan disebarkan bersama perangkat lunak, asalkan pemberitahuan hak
cipta dan teks lisensinya disertakan. Teks lisensi juga ikut terbit di situs pada `/licenses/`.

**Versi turunan.** Lora dan Playfair Display memiliki Reserved Font Name. Karena berkas di sini adalah subset
(versi modifikasi menurut OFL), keduanya tidak memakai nama aslinya: namanya diganti menjadi **Praktisin Serif**
dan **Praktisin Display** di metadata font (tabel `name`: nameID 1, 3, 4, 6), di PDF (`/BaseFont`), dan di label
antarmuka. Pemberitahuan hak cipta (nameID 0) dan URL lisensi (nameID 14) tidak diubah, dan nameID 13 berisi
pernyataan lisensi OFL 1.1. Glyph, metrik, dan tabel lain identik dengan subset asalnya (dijaga oleh
`web/tests/unit/fonts.test.ts`). Praktisin Serif dan Praktisin Display tetap berlisensi SIL OFL 1.1 dan tidak
dijual tersendiri. Kunci internal `lora` dan `playfair` di kode dan draf hanyalah ID data, bukan nama font.

## Pustaka JavaScript

- **jsPDF** (MIT): di-bundle oleh aplikasi web, dan `vendor/jspdf.umd.min.js` dipakai prototipe
  (header lisensi tetap utuh di berkasnya).
- Semua dependensi npm produksi (React, Next.js, fflate, Zod, React Hook Form, Radix UI, Lucide, dan
  turunannya) beserta teks lisensinya tercantum di
  [`web/public/licenses/THIRD_PARTY_LICENSES.txt`](web/public/licenses/THIRD_PARTY_LICENSES.txt),
  yang dibuat oleh `web/scripts/licenses.mjs`. Selain libheif, Mediabunny, dan FFmpeg di bawah ini, semuanya berlisensi permisif (MIT, ISC,
  Apache-2.0, BSD, 0BSD, MPL-2.0/Apache-2.0).
- **libheif** 1.23.7 dengan **libde265** (LGPL-3.0), lewat paket `libheif-js`: membuka foto HEIC di `/tools/heic-ke-jpg/`.
  Berkas `.wasm`-nya terbit apa adanya, terpisah dari kode aplikasi, dan bisa diganti dengan mengganti paketnya lalu membangun
  ulang. Pemberitahuan serta teks LGPL v3 dan GPL v3 ada di
  [`LGPL-libheif.txt`](web/public/licenses/LGPL-libheif.txt), yang juga terbit di `/licenses/`.
- **Mediabunny** 1.66.8 dan **@mediabunny/aac-encoder** 1.66.8 (MPL-2.0): membaca dan menulis video di `/tools/kompres-video/`,
  `/tools/potong-video/`, dan `/tools/ambil-audio/`. Kodenya tidak diubah; sumbernya ada di https://github.com/Vanilagy/mediabunny.
- **FFmpeg** (LGPL-2.1 atau lebih baru), hanya encoder AAC di dalam `@mediabunny/aac-encoder`, tanpa bagian GPL. Dimuat hanya bila
  browser tidak bisa membuat suara AAC. Pemberitahuan dan teks lisensinya ada di
  [`LGPL-ffmpeg.txt`](web/public/licenses/LGPL-ffmpeg.txt), yang juga terbit di `/licenses/`.
