/* Panduan singkat dan metadata setiap halaman /buat/<slug>/. Hanya diimpor komponen server (components/DocumentGuide.tsx
   dan app/buat/[dokumen]/page.tsx), sehingga isinya ada di HTML tetapi tidak ikut dalam JavaScript klien.
   Aturan isi: hanya fitur yang ada di kode; tanpa klaim hukum, tarif pajak, meterai, angka, atau testimoni.
   Setiap dokumen wajib punya panduan 200 sampai 350 kata yang berbeda (tests/unit/guides.test.ts). */

export interface Guide {
  /** judul halaman tanpa " di Praktisin" (seluruhnya maksimal 60 karakter) */
  title: string;
  /** meta description, maksimal 160 karakter */
  desc: string;
  /** kapan dokumen ini dipakai, satu teks per paragraf */
  when: string[];
  /** bagian yang perlu ada: [nama, penjelasan] */
  parts: [string, string][];
  /** 3 sampai 5 langkah membuatnya di Praktisin */
  steps: string[];
  /** 3 pertanyaan khusus dokumen ini */
  faq: [string, string][];
}

export const GUIDES: Record<string, Guide> = {
  invoice: {
    title: 'Buat Invoice Online dan Unduh PDF',
    desc: 'Buat invoice dengan logo, daftar item, diskon, dan info rekening. Total dihitung otomatis, lalu unduh sebagai PDF, PNG, atau JPG tanpa mendaftar.',
    when: [
      'Kirim invoice saat pekerjaan selesai, barang siap ditagih, atau termin pembayaran tiba. Pelanggan jadi tahu apa yang dibayar, berapa jumlahnya, dan ke rekening mana uangnya dikirim.',
      'Sepakati harga dan waktu pembayaran sebelum menagih. Bila pekerjaan dibagi beberapa tahap, buat satu invoice untuk setiap tahap agar sisa tagihan mudah dipantau.',
    ],
    parts: [
      ['Nomor dan tanggal', 'Nomor yang berurutan memudahkan kamu mencocokkan transfer masuk. Jatuh tempo bisa ditambahkan bila ada batas waktu.'],
      ['Penjual dan pelanggan', 'Nama usahamu, kontak, serta nama perusahaan atau orang yang ditagih.'],
      ['Rincian item', 'Nama barang atau jasa, jumlah, satuan, dan harga satuan.'],
      ['Cara membayar', 'Nama bank, nomor rekening, dan pemilik rekening.'],
    ],
    steps: [
      'Tekan Kosongkan untuk membuang data contoh, lalu isi nomor dan tanggal invoice.',
      'Lengkapi identitas bisnis dan unggah logo bila ada.',
      'Masukkan setiap item. Subtotal dan total langsung berubah di pratinjau.',
      'Tambahkan diskon, pajak, atau biaya lain hanya bila memang berlaku.',
      'Pilih template dan warna, lalu tekan Unduh PDF.',
    ],
    faq: [
      ['Bagaimana membuat invoice berikutnya untuk pelanggan lain?', 'Setelah mengunduh, pilih Buat Dokumen Baru. Identitas bisnis dan rekeningmu dibawa, data pelanggan dikosongkan, dan nomornya naik.'],
      ['Bisakah invoice memakai mata uang selain Rupiah?', 'Bisa. Ganti pilihan Mata uang di bagian Informasi invoice, dan format angkanya menyesuaikan.'],
      ['Pelanggan sudah melunasi, dokumen apa yang dibuat?', 'Buat kuitansi. Dari jendela yang muncul setelah unduhan, pilih Buat Kuitansi agar nama pembayar dan nomor invoice ikut tersalin.'],
    ],
  },
  kuitansi: {
    title: 'Buat Kuitansi dengan Terbilang Otomatis',
    desc: 'Buat kuitansi pembayaran dengan terbilang otomatis, metode pembayaran, dan tanda tangan penerima. Cetak satu lembar A5 atau dua rangkap di kertas A4.',
    when: [
      'Kuitansi dibuat setelah uang diterima, misalnya untuk pelunasan jasa, uang muka, sewa, atau iuran kegiatan. Pembayar menyimpannya sebagai bukti, sedangkan penerima memakainya untuk mencatat kas.',
      'Buat kuitansi pada hari yang sama dengan pembayaran. Kalau uangnya diterima bertahap, terbitkan satu lembar untuk setiap penerimaan dan jelaskan tahapnya di kolom Untuk pembayaran.',
    ],
    parts: [
      ['Nama pembayar', 'Tulis orang atau perusahaan yang menyerahkan uang pada kolom Telah diterima dari.'],
      ['Nominal', 'Angka dan terbilang harus sama supaya tidak menimbulkan pertanyaan.'],
      ['Tujuan pembayaran', 'Sebutkan dengan jelas, contohnya pelunasan invoice tertentu atau sewa ruang untuk bulan berjalan.'],
      ['Penerima', 'Nama, tempat, tanggal, dan tanda tangan orang yang menerima uang.'],
    ],
    steps: [
      'Isi nomor, tanggal, dan nama pembayar.',
      'Ketik nominal dalam angka. Praktisin menulis terbilangnya untukmu.',
      'Jelaskan untuk apa uang itu dibayarkan, lalu pilih metodenya, seperti tunai, transfer bank, atau QRIS.',
      'Lengkapi identitas dan nama penerima. Gambar tanda tangan boleh diunggah, boleh juga ditandatangani setelah dicetak.',
      'Tentukan ukuran kertas di Kustomisasi tampilan, kemudian unduh.',
    ],
    faq: [
      ['Bagaimana mencetak dua rangkap sekaligus?', 'Pilih kertas A4 tegak. Satu halaman berisi lembar untuk pembayar dan lembar arsip penerima, dipisahkan garis potong.'],
      ['Apakah terbilang perlu diketik sendiri?', 'Tidak. Teksnya mengikuti nominal, sehingga ikut berubah setiap kali angkanya kamu perbaiki.'],
      ['Apa bedanya dengan nota penjualan?', 'Kuitansi menerangkan satu penerimaan uang. Nota merinci barang yang dibeli beserta harga masing-masing.'],
    ],
  },
  penawaran: {
    title: 'Buat Surat Penawaran Harga Barang dan Jasa',
    desc: 'Susun surat penawaran harga dengan kop usaha, tabel item, masa berlaku, dan ketentuan pembayaran. Lihat hasilnya langsung, lalu unduh PDF.',
    when: [
      'Pakai surat ini ketika calon pelanggan meminta harga, atau saat kamu ingin mengajukan kerja sama lebih dulu. Isinya membantu mereka membandingkan pilihan sebelum menyetujui pesanan.',
      'Tanyakan dulu kebutuhan, jumlah, dan tenggatnya. Penawaran yang menjawab permintaan secara spesifik lebih mudah diputuskan daripada daftar harga umum yang dikirim ke semua orang.',
    ],
    parts: [
      ['Kop dan perihal', 'Pembaca langsung mengenali pengirim dan maksud surat.'],
      ['Penerima', 'Cantumkan nama perusahaan. Kolom u.p. dipakai bila surat ditujukan kepada orang tertentu.'],
      ['Tabel harga', 'Uraikan setiap pekerjaan atau produk agar tidak ada biaya yang terasa tersembunyi.'],
      ['Ketentuan', 'Masa berlaku, cara pembayaran, dan perkiraan waktu pengerjaan.'],
    ],
    steps: [
      'Tulis nomor surat, tanggal, kota, dan perihal.',
      'Isi kop perusahaan, lalu data pihak yang kamu tawari.',
      'Sesuaikan kalimat pembuka dengan kebutuhan mereka, jangan biarkan teks contoh.',
      'Susun daftar barang atau jasa berikut harganya. Jumlah akhirnya dihitung otomatis.',
      'Periksa ketentuan dan nama penandatangan, kemudian unduh suratnya.',
    ],
    faq: [
      ['Mengapa masa berlaku sebaiknya ditulis?', 'Harga bahan dan jadwalmu bisa berubah. Batas waktu memberi tahu calon pelanggan sampai kapan angka itu dapat dipegang.'],
      ['Bagaimana bila penawaran disetujui?', 'Lanjutkan ke invoice melalui dokumen terkait setelah mengunduh. Data penerima dan daftar item yang cocok akan disalin.'],
      ['Bisakah membuat beberapa versi harga?', 'Bisa. Simpan versi pertama, lalu gunakan Simpan sebagai Draf Baru dari menu draf untuk versi berikutnya.'],
    ],
  },
  suratjalan: {
    title: 'Buat Surat Jalan Pengiriman Barang',
    desc: 'Buat surat jalan berisi daftar barang, pengemudi, nomor kendaraan, dan alamat tujuan, lengkap dengan kolom tanda tangan tiga pihak.',
    when: [
      'Surat jalan menemani barang dari gudang sampai ke tangan penerima. Gunakan untuk pengiriman pesanan, pemindahan stok antar cabang, atau peminjaman perlengkapan acara, terutama bila barang dibawa oleh orang lain.',
      'Siapkan dokumen ini sebelum barang dimuat, bukan sesudah kendaraan berangkat. Dengan begitu, petugas gudang bisa mencentang barang satu per satu, dan pengemudi tahu apa saja yang menjadi tanggung jawabnya selama perjalanan.',
    ],
    parts: [
      ['Pengirim dan tujuan', 'Alamat lengkap serta nomor telepon kontak membantu pengemudi menemukan lokasi.'],
      ['Kendaraan', 'Nama pengemudi dan nomor polisi memudahkan petugas gerbang memeriksa muatan.'],
      ['Daftar barang', 'Nama, jumlah, dan satuan. Kolom keterangan cocok untuk warna, ukuran, atau kondisi.'],
      ['Tanda tangan', 'Tersedia ruang bagi pengirim, pengemudi, dan penerima.'],
    ],
    steps: [
      'Catat nomor, tanggal kirim, pengemudi, dan kendaraan yang dipakai.',
      'Isi identitas pengirim dan alamat tujuan.',
      'Daftarkan semua barang sesuai isi muatan, lalu cocokkan lagi dengan fisiknya.',
      'Unduh dan cetak secukupnya, misalnya untuk gudang, pengemudi, dan penerima.',
    ],
    faq: [
      ['Kenapa tidak ada kolom harga?', 'Dokumen ini hanya mencatat perpindahan barang. Untuk menagih, buat invoice secara terpisah.'],
      ['Apa yang dilakukan bila jumlah barang tidak cocok?', 'Minta penerima menulis selisihnya di lembar cetak sebelum tanda tangan, lalu simpan salinannya sebagai catatan kedua pihak.'],
      ['Bagaimana menghubungkannya dengan pesanan pelanggan?', 'Tambahkan Nomor pesanan di bagian Informasi pengiriman. Nomor itu dicetak bersama tanggal kirim dan data kendaraan.'],
    ],
  },
  nota: {
    title: 'Buat Nota Penjualan dan Struk Kasir',
    desc: 'Buat nota penjualan toko dengan hitungan total dan kembalian otomatis. Tersedia ukuran A5, A4, dan struk kasir 80 mm yang siap dicetak.',
    when: [
      'Nota cocok untuk transaksi langsung di toko, warung, bazar, atau penjualan lewat chat. Pembeli bisa mengecek belanjaannya, dan kamu punya catatan untuk menghitung penjualan harian.',
      'Beri nomor pada setiap transaksi secara berurutan. Saat toko tutup, kamu tinggal mencocokkan jumlah nota dengan uang di laci. Nota juga membantu ketika pembeli ingin menukar barang dan lupa tanggal belanjanya.',
    ],
    parts: [
      ['Identitas toko', 'Nama, alamat, dan nomor WhatsApp agar pembeli mudah menghubungi lagi.'],
      ['Belanjaan', 'Setiap barang dengan jumlah, satuan, dan harganya.'],
      ['Pembayaran', 'Total, uang yang diterima, dan kembalian.'],
      ['Pesan penutup', 'Ucapan terima kasih atau aturan penukaran barang di tokomu.'],
    ],
    steps: [
      'Buka Informasi transaksi, kemudian isi nomor dan tanggal. Nama pembeli dan kasir boleh kosong.',
      'Lengkapi nama toko, sekali saja bila drafnya kamu simpan.',
      'Tambahkan barang satu per satu sampai belanjaan lengkap.',
      'Masukkan uang diterima untuk melihat kembalian atau kekurangannya.',
      'Pilih ukuran kertas yang sesuai dengan printermu, lalu unduh.',
    ],
    faq: [
      ['Bisakah dicetak di printer kasir?', 'Ada pilihan Struk kasir 80 mm di Kustomisasi tampilan. Panjang halamannya mengikuti banyaknya barang.'],
      ['Bagaimana memberi potongan harga?', 'Tekan Diskon di bawah daftar barang, lalu pilih potongan berupa nominal Rupiah atau persentase.'],
      ['Bagaimana mengirim nota ke pembeli lewat HP?', 'Buka pilihan format unduhan dan simpan sebagai JPG. Gambar itu dapat dikirim melalui aplikasi chat yang biasa kamu pakai.'],
    ],
  },
  cv: {
    title: 'Buat CV Kerja Online dan Unduh PDF',
    desc: 'Tulis CV kerja lewat formulir: data diri, pengalaman, pendidikan, keahlian, dan sertifikasi. Pilih template, cek pratinjau, lalu unduh PDF.',
    when: [
      'Siapkan CV sebelum melamar kerja, mendaftar magang, atau mengajukan beasiswa. Perekrut memakainya untuk melihat pengalaman dan kemampuanmu dengan cepat, jadi dahulukan hal yang paling berhubungan dengan posisi tujuan.',
      'Baca iklan lowongan sebelum menulis. Tandai kemampuan yang diminta, lalu pastikan yang memang kamu kuasai terlihat di profil, pengalaman, atau daftar keahlian.',
    ],
    parts: [
      ['Kontak', 'Nama, telepon, dan email yang aktif. Tautan portofolio bersifat opsional.'],
      ['Profil singkat', 'Dua atau tiga kalimat tentang keahlian utama dan jenis pekerjaan yang kamu cari.'],
      ['Pengalaman', 'Posisi, tempat, periode, serta hasil kerja. Kegiatan organisasi bisa mengisi bagian ini bila kamu baru lulus.'],
      ['Pendidikan dan keahlian', 'Tulis yang relevan, tidak perlu semuanya.'],
    ],
    steps: [
      'Kosongkan formulir contoh, lalu isi data diri dan posisi yang dituju.',
      'Tambahkan pengalaman dari yang terbaru. Tulis satu pencapaian pada setiap baris.',
      'Masukkan riwayat pendidikan, keahlian, bahasa, dan pelatihan.',
      'Bandingkan template Modern, Minimal, dan Elegant sambil melihat pratinjau.',
      'Baca ulang ejaannya, kemudian unduh.',
    ],
    faq: [
      ['Haruskah memakai foto?', 'Ikuti permintaan di lowongan. Foto tampil pada template Modern dan Minimal, sedangkan Elegant tidak menampilkannya.'],
      ['Bagaimana mengubah urutan pengalaman?', 'Gunakan tombol panah ke atas pada kartu pengalaman. Pratinjau langsung mengikuti susunan baru.'],
      ['Bisakah menyimpan CV berbeda untuk tiap lowongan?', 'Bisa. Ganti posisinya, lalu tekan Simpan Draf. Praktisin menawarkan penyimpanan sebagai draf baru supaya versi lama tetap ada.'],
    ],
  },
  lamaran: {
    title: 'Buat Surat Lamaran Kerja Siap Kirim',
    desc: 'Buat surat lamaran kerja dengan susunan formal: tujuan, data diri, isi, dan daftar lampiran. Sesuaikan untuk tiap perusahaan, lalu unduh PDF.',
    when: [
      'Surat lamaran mendampingi CV saat kamu mengirim berkas ke perusahaan. Isinya bukan mengulang riwayat kerja, melainkan menjelaskan mengapa kamu tertarik dan apa yang bisa kamu bantu pada posisi tersebut.',
      'Hindari mengirim surat yang sama ke semua tempat. Mengganti nama perusahaan saja tidak cukup; sebutkan satu alasan yang memang berkaitan dengan pekerjaan di sana.',
    ],
    parts: [
      ['Tujuan', 'Posisi, nama perusahaan, dan pihak yang menerima. Tulis Bagian Personalia bila namanya tidak diketahui.'],
      ['Data pelamar', 'Nama, pendidikan terakhir, alamat, dan kontak yang mudah dihubungi.'],
      ['Alasan melamar', 'Hubungkan pengalamanmu dengan kebutuhan yang disebut di iklan lowongan.'],
      ['Lampiran', 'Daftar berkas yang benar-benar kamu sertakan.'],
    ],
    steps: [
      'Isi posisi yang dilamar dan perusahaan yang dituju, persis seperti tertulis di lowongan.',
      'Lengkapi data dirimu.',
      'Tulis ulang bagian pembuka, isi, dan penutup dengan kata-katamu sendiri.',
      'Sebutkan lampiran, satu berkas per baris. Nomor urutnya dibuat otomatis.',
      'Pilih template Formal atau Minimal, lalu simpan hasilnya sebagai PDF.',
    ],
    faq: [
      ['Berapa panjang surat yang baik?', 'Usahakan cukup satu halaman. Pratinjau menunjukkan bila tulisanmu sudah melewati batas halaman pertama.'],
      ['Apakah data dari CV harus diketik lagi?', 'Tidak semuanya. Unduh CV-mu dulu, lalu pilih Buat Surat Lamaran di jendela berikutnya agar nama dan kontak tersalin.'],
      ['Mengapa data diri tidak muncul sebagai daftar?', 'Template Minimal hanya menaruh nama dan kontak di bagian atas. Gunakan Formal bila ingin daftar data diri lengkap.'],
    ],
  },
  sertifikat: {
    title: 'Buat Sertifikat Pelatihan dan Penghargaan',
    desc: 'Buat sertifikat pelatihan, seminar, atau lomba ukuran A4 mendatar dengan logo penyelenggara dan dua penandatangan. Unduh sebagai PDF atau gambar.',
    when: [
      'Panitia biasanya membagikan sertifikat seusai pelatihan, seminar, lomba, atau kegiatan sukarela. Bagi penerima, lembar ini menunjukkan peran mereka, entah sebagai peserta, pemateri, juara, maupun panitia.',
      'Kumpulkan ejaan nama sejak pendaftaran dan minta peserta memeriksanya. Memperbaiki satu huruf sebelum acara jauh lebih mudah daripada mencetak ulang setelah lembar dibagikan. Tentukan juga siapa yang menandatangani supaya pengesahan tidak tertunda.',
    ],
    parts: [
      ['Nama penerima', 'Cocokkan dengan daftar hadir, termasuk gelar dan ejaan yang dipakai penerima.'],
      ['Peran', 'Contohnya Peserta, Narasumber, atau Juara Pertama.'],
      ['Keterangan kegiatan', 'Nama acara, waktu pelaksanaan, dan lama pelatihan bila perlu.'],
      ['Pengesahan', 'Penyelenggara, nomor, serta nama dan jabatan penandatangan.'],
    ],
    steps: [
      'Ganti judul bila perlu, misalnya menjadi Piagam Penghargaan.',
      'Tulis nama penerima, perannya, dan uraian kegiatan yang ringkas.',
      'Unggah logo penyelenggara dan isi satu atau dua penandatangan.',
      'Pilih gaya Elegant, Modern, atau Classic beserta warnanya.',
      'Unduh, lalu ganti nama penerima untuk lembar selanjutnya.',
    ],
    faq: [
      ['Bisakah membuat sertifikat untuk banyak peserta sekaligus?', 'Belum. Saat ini satu sertifikat dibuat untuk satu nama. Simpan drafnya supaya detail acara tidak perlu diisi ulang.'],
      ['Bagaimana jika penandatangannya hanya satu orang?', 'Kosongkan nama penandatangan kedua. Kolom yang tersisa otomatis berada di tengah.'],
      ['Format apa yang dipakai untuk mencetak?', 'Pilih PDF dan kertas A4 mendatar. Untuk dibagikan lewat pesan atau media sosial, PNG lebih praktis.'],
    ],
  },
  resmi: {
    title: 'Buat Surat Resmi dan Undangan Rapat',
    desc: 'Susun surat resmi organisasi dengan kop, nomor, perihal, detail acara, dan tembusan. Cocok untuk undangan rapat, permohonan, dan pemberitahuan.',
    when: [
      'Gunakan surat resmi untuk undangan rapat, permohonan izin tempat, pemberitahuan kepada anggota, atau pengajuan kerja sama. Sekolah, yayasan, komunitas, dan kantor memerlukannya ketika pesan harus tercatat dan mewakili lembaga.',
      'Pakai satu surat untuk satu keperluan. Penerima lebih cepat menanggapi bila maksudnya terbaca di perihal dan paragraf pertama, tanpa harus mencari di antara beberapa urusan.',
    ],
    parts: [
      ['Kop organisasi', 'Logo, nama lembaga, alamat, dan kontak sekretariat.'],
      ['Nomor, lampiran, perihal', 'Ketiganya memudahkan surat dicari kembali di arsip.'],
      ['Isi', 'Mulai dengan maksud surat, lanjutkan rincian, lalu tutup dengan harapan atau ucapan terima kasih.'],
      ['Penandatangan', 'Nama dan jabatan orang yang mewakili lembaga.'],
    ],
    steps: [
      'Masukkan nomor sesuai urutan di buku agenda suratmu, disusul tanggal dan perihal.',
      'Isi kop, kemudian pihak yang dituju.',
      'Ubah kalimat pembuka dan isi lanjutan sesuai keperluan.',
      'Untuk undangan, buka Detail acara dan isi hari, waktu, tempat, serta agenda.',
      'Tambahkan tembusan bila ada pihak lain yang perlu tahu, lalu unduh.',
    ],
    faq: [
      ['Bagaimana jika suratnya bukan undangan?', 'Kosongkan seluruh Detail acara. Bagian itu hilang dari surat, sehingga paragraf isi langsung menyambung.'],
      ['Bagaimana menulis tembusan?', 'Ketik satu penerima per baris di kolom Tembusan. Daftarnya diberi nomor dan diletakkan di bawah tanda tangan.'],
      ['Bisakah kop yang sama dipakai untuk surat berikutnya?', 'Bisa. Simpan draf, lalu tekan Gandakan di Draf Saya. Salinannya memakai kop yang sama dengan nomor baru.'],
    ],
  },
};

/** Panduan dokumen id. Gagal saat build bila dokumen baru belum punya panduan. */
export const guideOf = (id: string): Guide => {
  const g = Object.hasOwn(GUIDES, id) ? GUIDES[id] : undefined;
  if (!g) throw new Error(`Dokumen "${id}" belum punya panduan di lib/documents/guides.ts`);
  return g;
};
