# Pemberitahuan pihak ketiga

Praktisin menyertakan komponen pihak ketiga berikut. Masing-masing tetap di bawah lisensinya sendiri.

## Font (SIL Open Font License 1.1)

Berkas font di `web/public/fonts/doc/`, `web/src/app/fonts/`, dan `fonts/` (prototipe) adalah subset dari:

| Font | Hak cipta | Lisensi |
| --- | --- | --- |
| Plus Jakarta Sans | Copyright 2020 The Plus Jakarta Sans Project Authors | [OFL-plus-jakarta-sans.txt](web/public/licenses/OFL-plus-jakarta-sans.txt) |
| Inter | Copyright 2016 The Inter Project Authors | [OFL-inter.txt](web/public/licenses/OFL-inter.txt) |
| Lora | Copyright 2011 The Lora Project Authors, Reserved Font Name "Lora" | [OFL-lora.txt](web/public/licenses/OFL-lora.txt) |
| Playfair Display | Copyright 2017 The Playfair Display Project Authors, Reserved Font Name "Playfair Display" | [OFL-playfair-display.txt](web/public/licenses/OFL-playfair-display.txt) |

OFL mengizinkan font dipakai, disematkan, dan disebarkan bersama perangkat lunak, asalkan pemberitahuan hak
cipta dan teks lisensinya disertakan. Teks lisensi juga ikut terbit di situs pada `/licenses/`.

## Pustaka JavaScript

- **jsPDF** (MIT): di-bundle oleh aplikasi web, dan `vendor/jspdf.umd.min.js` dipakai prototipe
  (header lisensi tetap utuh di berkasnya).
- Semua dependensi npm produksi (React, Next.js, fflate, Zod, React Hook Form, Radix UI, Lucide, dan
  turunannya) beserta teks lisensinya tercantum di
  [`web/public/licenses/THIRD_PARTY_LICENSES.txt`](web/public/licenses/THIRD_PARTY_LICENSES.txt),
  yang dibuat oleh `web/scripts/licenses.mjs`. Semuanya berlisensi permisif (MIT, ISC, Apache-2.0, BSD,
  0BSD, MPL-2.0/Apache-2.0).
