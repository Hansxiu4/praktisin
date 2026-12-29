/* Panduan dan metadata setiap halaman /tools/<slug>/. Hanya diimpor komponen server, seperti lib/documents/guides.ts,
   dengan aturan isi yang sama: hanya fitur yang ada; tanpa klaim hukum, pajak, atau meterai; 200 sampai 350 kata
   (tests/unit/tools.test.ts). */
import type { Guide } from '@/lib/documents/guides';

export interface ToolGuideText extends Guide {
  /** kalimat pembuka di bawah judul halaman */
  lead: string;
  /** judul panduan dan judul bagian `parts` */
  heading: string;
  partsTitle: string;
  /** pengganti kalimat privasi di bawah tool, bila sebagian isian memang keluar dari halaman atas perintah pengguna */
  privasi?: string;
}

export const TOOL_GUIDES: Record<string, ToolGuideText> = {
  terbilang: {
    title: 'Terbilang Rupiah: Ubah Angka ke Huruf',
    desc: 'Ketik nominal Rupiah dan dapatkan terbilangnya seketika, lengkap dengan sen dan pilihan huruf besar atau kecil. Salin untuk kuitansi, invoice, atau cek.',
    lead: 'Ketik nominalnya, lalu salin tulisan hurufnya ke kuitansi, invoice, atau cek.',
    heading: 'Cara menulis terbilang Rupiah',
    partsTitle: 'Letak terbilang di tiap dokumen',
    when: [
      'Terbilang adalah nominal yang ditulis dengan huruf. Pembaca punya dua cara memeriksa jumlah yang sama, sehingga satu angka nol yang kurang atau berlebih lebih cepat ketahuan.',
      'Kamu biasanya membutuhkannya saat mengisi kuitansi tulis tangan, melengkapi invoice di Word atau Excel, atau menulis cek.',
    ],
    parts: [
      ['Kuitansi', 'Tulis di baris “Uang sejumlah”, lengkap dengan kata rupiah. Angkanya ditaruh terpisah di kotak nominal.'],
      ['Invoice', 'Letakkan satu baris di bawah total akhir, sesudah diskon dan biaya lain dihitung. Subtotal tidak perlu diberi terbilang.'],
      ['Cek', 'Mulai dari tepi kiri baris jumlah, lalu coret sisa ruang kosong supaya tidak ada kata yang bisa ditambahkan. Ikuti petunjuk bankmu bila formatnya berbeda.'],
      ['Nominal dengan sen', 'Rp1.250,50 menjadi seribu dua ratus lima puluh rupiah lima puluh sen. Tanpa sen, berhenti di kata rupiah.'],
    ],
    steps: [
      'Ketik atau tempel nominal. Titik memisahkan ribuan, koma memisahkan sen.',
      'Cocokkan angka yang muncul di atas hasil dengan nominal di dokumenmu.',
      'Pilih gaya huruf, lalu tentukan apakah kata rupiah ikut ditulis.',
      'Tekan Salin Terbilang dan tempel di dokumen. Salin Angka memberi nominal dengan format Rp.',
    ],
    faq: [
      ['Seribu atau satu ribu?', 'Pakai seribu untuk 1.000, seratus untuk 100, dan sepuluh untuk 10. Mulai dari 2.000 sebutkan angkanya: dua ribu, tiga ribu, dan seterusnya.'],
      ['Kapan sebaiknya memakai huruf besar semua?', 'Saat formulir memintanya, atau saat tulisan tangan perlu lebih mudah dibaca. Untuk kuitansi dan invoice biasa, kapital di awal kalimat sudah cukup.'],
      ['Berapa nominal terbesar yang bisa diubah?', 'Sampai 999.999.999.999.999 atau ratusan triliun rupiah. Angka negatif ditolak karena jumlah pembayaran ditulis tanpa tanda minus.'],
    ],
  },
  whatsapp: {
    title: 'Link WhatsApp: Buat Link wa.me Gratis',
    desc: 'Buat link wa.me dari nomor HP, lengkap dengan pesan pembuka. Salin untuk bio Instagram, katalog, atau invoice, tanpa menyimpan nomor lebih dulu.',
    lead: 'Isi nomor dan pesan pembuka, lalu bagikan hasilnya. Pelanggan tinggal mengetuk untuk menghubungimu.',
    heading: 'Cara membuat link WhatsApp',
    partsTitle: 'Tempat memasang link',
    privasi: 'Diolah di browsermu dan tidak disimpan. Nomor dan pesan baru sampai ke WhatsApp saat link itu dibuka.',
    when: [
      'Link WhatsApp membuka percakapan dengan nomormu tanpa pelanggan perlu menyimpan kontak. Pesan pembukanya sudah terisi, jadi mereka cukup menekan kirim.',
      'Cocok untuk toko online, jasa, atau panitia acara yang sering menerima pertanyaan serupa.',
    ],
    parts: [
      ['Bio media sosial', 'Pakai pesan umum seperti “Halo, saya mau tanya soal produknya”. Kamu langsung tahu orang itu datang dari profilmu.'],
      ['Katalog atau marketplace pribadi', 'Buat satu link untuk tiap barang dan sebut nama barangnya di pesan, supaya kamu tidak perlu bertanya ulang.'],
      ['Invoice', 'Kirim link konfirmasi pembayaran bersama tagihan. Sediakan tempat untuk nomor invoice dan nama pengirim.'],
      ['Poster dan kemasan', 'Link panjang sulit diketik dari kertas. Ubah menjadi kode yang bisa dipindai kamera HP.'],
    ],
    steps: [
      'Ketik nomor dengan awalan 08 atau +62. Nomor luar negeri diawali tanda + dan kode negaranya.',
      'Tulis pesan pembuka atau pilih salah satu contoh, lalu sesuaikan.',
      'Baca pratinjau. Kata di antara tanda bintang akan tampil tebal.',
      'Tekan Buka WhatsApp untuk mencoba, kemudian Salin Link dan pasang di tempat yang kamu mau.',
    ],
    faq: [
      ['Apakah nomor saya terlihat orang lain?', 'Ya. Nomor tertulis di dalam link, jadi siapa pun yang menerimanya bisa membacanya. Pakai nomor usaha bila tidak ingin membagikan nomor pribadi.'],
      ['Kenapa muncul keterangan nomor tidak ada di WhatsApp?', 'Alat ini hanya memeriksa cara penulisan, bukan pendaftaran. Cocokkan lagi angkanya, lalu pastikan nomor itu aktif di WhatsApp.'],
      ['Apakah link ini punya masa berlaku?', 'Link tidak dibuat atau disimpan oleh Praktisin, sehingga tidak ada batas waktu dari kami. Link berhenti berguna bila nomornya tidak lagi dipakai.'],
    ],
  },
  qr: {
    title: 'QR Code Generator: Link, WhatsApp, WiFi',
    desc: 'Buat QR code untuk link, teks, WhatsApp, atau WiFi. Atur warna, tambahkan logo dan ajakan, lalu unduh PNG, SVG, atau PDF A4 siap cetak.',
    lead: 'Pilih jenis isinya, lihat hasilnya langsung, lalu unduh untuk layar atau cetak.',
    heading: 'Cara membuat QR yang mudah dipindai',
    partsTitle: 'Pilih jenis sesuai kebutuhan',
    when: [
      'QR memindahkan isi dari kertas ke HP tanpa mengetik: menu di meja, alamat toko di kemasan, atau sandi internet di ruang tamu.',
      'Isi tersimpan langsung di dalam gambarnya. Tidak ada halaman perantara, sehingga isinya juga tidak bisa diganti setelah dicetak.',
    ],
    parts: [
      ['Link', 'Untuk menu, katalog, formulir, atau peta. Alamat pendek menghasilkan kotak yang lebih besar dan lebih cepat terbaca.'],
      ['WhatsApp', 'Membuka percakapan ke nomormu dengan pesan yang sudah terisi.'],
      ['WiFi', 'HP tamu tersambung tanpa mengetik sandi. Tempel di dalam ruangan saja, karena siapa pun yang memindai bisa melihat sandinya.'],
      ['Teks', 'Untuk nomor seri, kode barang, atau catatan singkat yang tetap terbaca tanpa internet.'],
    ],
    steps: [
      'Pilih jenis isi dan lengkapi kolomnya. Gambar berubah selagi kamu mengetik.',
      'Atur warna, logo, dan ajakan bila perlu. Kombinasi yang sulit dipindai ditolak.',
      'Unduh PNG untuk layar, SVG untuk percetakan, atau PDF A4 untuk printer.',
      'Coba pindai dengan dua HP berbeda sebelum mencetak banyak.',
    ],
    faq: [
      ['Berapa ukuran cetak yang aman?', 'Untuk dipindai dari dekat, mulai dari lebar sekitar 3 cm. Poster yang dilihat dari jauh perlu lebih besar: kira-kira sepersepuluh jarak pindainya.'],
      ['Kenapa isi lebih terbatas saat memakai logo?', 'Logo menutup sebagian kotak. Sebagai gantinya QR menyimpan data cadangan lebih banyak, sehingga ruang untuk isinya berkurang.'],
      ['Apakah QR ini bisa kedaluwarsa?', 'Gambarnya tidak punya batas waktu. Yang bisa berhenti bekerja adalah tujuannya, misalnya halaman yang dihapus atau sandi yang diganti.'],
    ],
  },
  pngjpg: {
    title: 'PNG ke JPG: Resolusi Tetap, Gratis',
    desc: 'Ubah PNG ke JPG kualitas tertinggi tanpa mengubah resolusi. Bisa banyak file sekaligus, latar transparan bisa dipilih, dan gambar tidak dikirim ke server.',
    lead: 'Resolusi tetap, kualitas tertinggi. Pilih satu atau banyak PNG, lalu unduh hasilnya.',
    heading: 'Cara mengubah PNG menjadi JPG',
    partsTitle: 'Kapan memakai JPG',
    privasi: 'Diolah di browsermu. Gambar tidak dikirim dan tidak disimpan.',
    when: [
      'Tangkapan layar dan ekspor dari aplikasi desain sering berupa PNG yang besar. Sebagian formulir lamaran, marketplace, dan portal pendaftaran hanya menerima JPG.',
      'Alat ini mengganti formatnya saja. Lebar dan tinggi gambar tidak disentuh.',
    ],
    parts: [
      ['Foto', 'JPG dirancang untuk gradasi warna yang halus. Ukurannya jauh lebih kecil, sedangkan bedanya sulit terlihat.'],
      ['Tangkapan layar berisi teks', 'Pilih kualitas tertinggi supaya tepi huruf tetap rapi. Bila tempat tujuannya menerima PNG, lebih baik biarkan sebagai PNG.'],
      ['Logo transparan', 'JPG tidak mengenal bagian tembus pandang. Tentukan warna latarnya, misalnya putih untuk kertas.'],
      ['Gambar yang masih akan diedit', 'Simpan PNG aslinya. Setiap penyimpanan JPG membuang sedikit data lagi.'],
    ],
    steps: [
      'Tekan Pilih File PNG atau seret gambarnya ke halaman.',
      'Biarkan kualitas tertinggi, atau pilih file lebih kecil untuk dikirim lewat chat.',
      'Bila ada bagian transparan, atur warna latarnya.',
      'Tekan Ubah ke JPG, lalu unduh satu per satu atau semuanya dalam ZIP.',
    ],
    faq: [
      ['Apakah kualitasnya persis sama?', 'Tidak persis. JPG selalu membuang sedikit data, tetapi pada kualitas tertinggi selisihnya sangat kecil. Jumlah pikselnya tidak berubah.'],
      ['Kenapa hasil JPG malah lebih besar?', 'Gambar dengan sedikit warna, seperti diagram, sudah sangat padat sebagai PNG. Pakai pilihan file lebih kecil atau tetap gunakan PNG.'],
      ['Berapa banyak gambar sekali proses?', 'Sampai 20 file, dengan total 100 MB. Satu gambar boleh sampai 25 MB dan 50 megapiksel.'],
    ],
  },
  jpgpng: {
    title: 'JPG ke PNG: Resolusi Tetap, Gratis',
    desc: 'Ubah JPG atau JPEG ke PNG dengan resolusi tetap dan tanpa kehilangan detail. Banyak file sekaligus, langsung di browser, gambar tidak dikirim ke server.',
    lead: 'Resolusi tetap dan setiap piksel dipertahankan. Pilih fotonya, lalu unduh sebagai PNG.',
    heading: 'Cara mengubah JPG menjadi PNG',
    partsTitle: 'Kapan memakai PNG',
    privasi: 'Diolah di browsermu. Gambar tidak dikirim dan tidak disimpan.',
    when: [
      'PNG menyimpan gambar tanpa membuang data. Format ini cocok bila gambar akan disunting berkali-kali atau aplikasi tujuannya menolak JPG.',
      'Perlu diingat, mengganti format tidak memperbaiki foto yang sudah buram atau pecah.',
    ],
    parts: [
      ['Bahan desain', 'Ubah sekali di awal, kemudian sunting dan simpan sebagai PNG. Gambarnya tidak menurun lagi setiap kali disimpan.'],
      ['Tanda tangan atau stempel', 'Mulai dari PNG, lalu hapus latarnya di aplikasi desain. Alat ini sendiri tidak membuat latar menjadi transparan.'],
      ['Gambar berisi teks', 'Tepi huruf tidak bertambah kabur pada penyimpanan berikutnya.'],
      ['Foto untuk dikirim', 'Tetap pakai JPG. Versi PNG bisa beberapa kali lebih berat tanpa terlihat lebih bagus.'],
    ],
    steps: [
      'Pilih foto JPG atau JPEG dari perangkatmu.',
      'Periksa resolusi yang tampil di bawah nama tiap file.',
      'Tekan Ubah ke PNG dan tunggu sampai selesai. Tombol Batal tersedia selama proses.',
      'Bandingkan ukuran sebelum dan sesudahnya, kemudian unduh.',
    ],
    faq: [
      ['Kenapa file PNG jadi besar?', 'JPG membuang data yang kurang terlihat, sedangkan PNG menyimpan semuanya. Foto dengan banyak detail menghasilkan file yang paling besar.'],
      ['Apakah foto menjadi lebih tajam?', 'Tidak. Hasilnya sama dengan tampilan JPG aslinya, termasuk bercak kompresi yang sudah ada.'],
      ['Foto dari HP miring, apakah ikut miring?', 'Arah foto mengikuti yang kamu lihat di galeri. Info kamera dan lokasi tidak ikut ke file PNG.'],
    ],
  },
  gambarpdf: {
    title: 'Gambar ke PDF: Satukan JPG dan PNG',
    desc: 'Satukan foto JPG, PNG, dan WebP menjadi satu PDF. Resolusi tetap, JPG tidak dikompres ulang, urutan bisa diatur, dan data lokasi foto dibuang.',
    lead: 'Resolusi tetap dan JPG tidak dikompres ulang. Susun urutannya, lalu unduh satu PDF.',
    heading: 'Cara membuat PDF dari gambar',
    partsTitle: 'Pengaturan yang pas',
    privasi: 'Diolah di browsermu. Gambar tidak dikirim dan tidak disimpan.',
    when: [
      'Panitia, HRD, dan bagian keuangan biasanya meminta satu lampiran, bukan belasan foto terpisah. PDF menjaga urutannya dan mudah dicetak.',
      'Pakai untuk foto ijazah, struk belanja, halaman buku tulis, atau bukti serah terima barang.',
    ],
    parts: [
      ['Berkas lamaran', 'Pilih A4 tegak dengan margin kecil. Urutkan surat lamaran, CV, lalu ijazah dan lampiran lain.'],
      ['Dokumen kantor', 'F4 cocok untuk kertas folio 215 x 330 mm. Samakan dengan kertas di printer supaya tidak mengecil saat dicetak.'],
      ['Foto untuk dilihat di layar', 'Pilih Ikuti gambar dan tanpa margin. Tiap halaman mengikuti bentuk fotonya.'],
      ['Campuran tegak dan mendatar', 'Arah otomatis memutar halaman sesuai gambarnya, jadi tidak ada yang terpotong.'],
    ],
    steps: [
      'Pilih semua gambar sekaligus, atau tambahkan bertahap.',
      'Seret baris atau tekan Naik dan Turun sampai urutannya benar.',
      'Tentukan ukuran halaman, arah, dan margin.',
      'Tekan Buat PDF, kemudian unduh atau bagikan. Buka sekali untuk memeriksa sebelum dikirim.',
    ],
    faq: [
      ['Apakah foto saya diperkecil?', 'Tidak. Data JPG dimasukkan apa adanya, dan PNG disimpan tanpa membuang detail. Akibatnya ukuran PDF kira-kira sama dengan jumlah semua fotonya.'],
      ['Apakah lokasi foto ikut terbagikan?', 'Tidak. Lokasi GPS, info kamera, dan komentar di dalam foto dibuang sebelum masuk PDF. Isi yang terlihat di gambar tentu tetap ada.'],
      ['Kenapa foto iPhone saya ditolak?', 'Kemungkinan formatnya HEIC. Tekan Buka di HEIC ke JPG di bawah daftar, ubah, lalu pilih hasilnya di sini.'],
    ],
  },
  heicjpg: {
    title: 'HEIC ke JPG: Foto iPhone, Gratis',
    desc: 'Ubah foto HEIC dari iPhone menjadi JPG atau PNG dengan resolusi tetap. Bisa banyak foto sekaligus, lokasi GPS dibuang, dan foto tidak dikirim ke server.',
    lead: 'Resolusi tetap dan arah foto benar. Pilih foto HEIC dari iPhone, lalu unduh sebagai JPG.',
    heading: 'Cara mengubah foto HEIC menjadi JPG',
    partsTitle: 'Memilih hasil yang tepat',
    privasi: 'Diolah di browsermu. Foto tidak dikirim dan tidak disimpan.',
    when: [
      'iPhone dan iPad menyimpan foto sebagai HEIC supaya hemat tempat. Banyak komputer Windows, formulir online, dan aplikasi kantor belum bisa membukanya.',
      'Dengan alat ini, foto KTP, ijazah, atau produk dari iPhone bisa langsung diunggah ke tempat yang meminta JPG.',
    ],
    parts: [
      ['JPG kualitas tertinggi', 'Pilihan awal untuk dicetak atau diarsipkan. Filenya biasanya lebih besar daripada HEIC, karena HEIC memang lebih padat.'],
      ['JPG lebih kecil', 'Pas untuk dikirim lewat chat atau email. Bedanya baru terlihat bila foto diperbesar.'],
      ['PNG', 'Gunakan bila foto akan disunting berulang kali. Siapkan ruang, sebab satu foto bisa mencapai puluhan megabita.'],
      ['Live Photo dan HDR', 'Live Photo menghasilkan foto diamnya saja. Foto HDR disesuaikan ke layar biasa, sehingga bagian terangnya bisa tampak lain.'],
    ],
    steps: [
      'Pindahkan foto dari iPhone tanpa mengubah formatnya, misalnya lewat kabel atau AirDrop.',
      'Masukkan satu foto atau sampai 20 foto sekaligus.',
      'Tentukan hasilnya, kemudian tekan tombol Ubah.',
      'Simpan satu per satu, atau ambil semuanya dalam satu ZIP.',
    ],
    faq: [
      ['Mengapa proses pertama agak lama?', 'Sebagian browser belum mengenal HEIC, jadi pembukanya diunduh dulu dari situs ini. Foto berikutnya lebih cepat.'],
      ['Apakah warna fotonya berubah?', 'Warna luas dari kamera iPhone dipertahankan bila browsermu bisa menyimpan profilnya. Bila tidak, warnanya disesuaikan dan kamu diberi tahu.'],
      ['Bisakah iPhone langsung memotret dalam JPG?', 'Bisa. Buka Pengaturan, Kamera, Format, lalu pilih Paling Kompatibel. Foto lama tetap HEIC.'],
    ],
  },
  dngjpg: {
    title: 'DNG ke JPG, PNG, dan PDF: Foto RAW',
    desc: 'Ubah foto RAW berformat DNG dari HP atau kamera menjadi JPG, PNG, atau PDF pada resolusi penuh. Diolah di browser, tanpa mengirim fotonya.',
    lead: 'Foto RAW diolah pada resolusi penuh. Pilih file DNG, lalu simpan sebagai JPG, PNG, atau PDF.',
    heading: 'Cara membuka dan mengubah file DNG',
    partsTitle: 'Pilihan yang memengaruhi hasil',
    privasi: 'Diolah di browsermu. Foto RAW tidak dikirim dan tidak disimpan.',
    when: [
      'DNG menyimpan data mentah dari sensor. Mode RAW di banyak HP Android, ProRAW di iPhone, dan aplikasi kamera profesional memakainya.',
      'File ini jarang bisa dilihat di chat, situs cetak foto, atau aplikasi kantor. Ubah dulu supaya bisa dibuka siapa saja.',
    ],
    parts: [
      ['Olah dari RAW', 'Warna dibentuk ulang dari data sensor memakai keterangan di dalam file. Hasilnya bisa lebih polos atau lebih terang dibanding aplikasi kamera.'],
      ['Pakai warna kamera', 'Pilihan ini muncul bila DNG menyimpan JPG buatan kamera yang resolusinya setara. JPG itulah yang diambil.'],
      ['JPG, PNG, atau PDF', 'JPG cocok untuk dibagikan. PNG untuk disunting lagi. PDF menaruh tiap foto di satu halaman A4.'],
      ['Batas ukuran', 'Sampai 10 foto, masing-masing 100 MB dan 50 MP. Semuanya diproses bergiliran supaya hemat memori.'],
    ],
    steps: [
      'Salin file DNG asli dari HP atau kartu memori, bukan dari chat.',
      'Tambahkan filenya, lalu tunggu resolusinya terbaca.',
      'Tentukan format hasil dan sumber warnanya.',
      'Tekan Ubah, lalu cek hasilnya sebelum menghapus foto RAW.',
    ],
    faq: [
      ['Kenapa warnanya berbeda dari di HP?', 'Aplikasi kamera menambahkan racikan warna, penghalus, dan penajamnya sendiri. Racikan itu tidak tersimpan di data RAW.'],
      ['Apakah CR2, NEF, atau ARW bisa dibuka?', 'Belum. Ubah dulu ke DNG dengan Adobe DNG Converter, atau ekspor JPG dari aplikasi kameranya.'],
      ['Mengapa HP saya gagal memproses?', 'Foto RAW besar butuh banyak memori. Kerjakan satu foto dulu, tutup tab lain, atau pindah ke komputer.'],
    ],
  },
  sertifikatmassal: {
    title: 'Sertifikat Massal dari Excel atau CSV',
    desc: 'Tempel daftar peserta atau pilih file Excel, periksa namanya, lalu unduh semua sertifikat sebagai satu PDF atau ZIP.',
    lead: 'Satu rancangan sertifikat, banyak nama. Semua baris diperiksa dulu sebelum sertifikatnya dibuat.',
    heading: 'Cara membuat banyak sertifikat sekaligus',
    partsTitle: 'Kolom yang bisa berbeda per orang',
    privasi: 'Dibuat di browsermu. Daftar nama tidak dikirim dan tidak disimpan.',
    when: [
      'Panitia pelatihan, webinar, dan lomba biasanya sudah punya daftar hadir di Excel. Daftar itu bisa langsung dipakai tanpa mengetik nama satu per satu.',
      'Untuk satu atau dua penerima, Editor Sertifikat lebih cepat. Rancangannya sama, jadi hasilnya pun sama.',
    ],
    parts: [
      ['Nama', 'Wajib ada, paling panjang 60 huruf. Gelar seperti S.Pd. boleh ditulis di belakangnya.'],
      ['Nomor sertifikat', 'Ambil dari kolom, urutkan otomatis dari nomor di editor, atau kosongkan.'],
      ['Diberikan sebagai', 'Misalnya Peserta, Pembicara, atau Juara 1.'],
      ['Keterangan', 'Kalimat kegiatan yang berbeda untuk tiap penerima.'],
    ],
    steps: [
      'Atur template, penyelenggara, dan tanda tangan di Editor Sertifikat.',
      'Tempel daftar nama di sini, atau pilih file .xlsx atau .csv.',
      'Cocokkan kolom dan lihat pratinjaunya.',
      'Perbaiki baris yang ditandai, lalu klik Buat.',
    ],
    faq: [
      ['Mengapa sebagian nama ditandai?', 'Huruf di luar font, misalnya aksara Arab atau emoji, tidak bisa dicetak. Nama itu ditandai supaya kamu bisa menulisnya dengan huruf Latin, bukan dihapus diam-diam.'],
      ['Nomor saya berawalan nol, tetapi nolnya hilang?', 'Excel menyimpannya sebagai angka. Ubah format kolomnya menjadi Teks, ketik ulang nomornya, lalu simpan.'],
      ['Pilih satu PDF atau ZIP?', 'Satu PDF praktis untuk dicetak. ZIP berisi file terpisah dengan nama penerima, cocok untuk dikirim satu per satu. Bila logonya besar, ZIP bisa jauh lebih berat karena logo itu tersimpan di setiap file.'],
    ],
  },
  ubahukuran: {
    title: 'Ubah Ukuran Gambar: Piksel dan Persen',
    desc: 'Ubah ukuran JPG, PNG, dan WebP dalam piksel atau persen, satu atau banyak sekaligus. Potong 1:1, 4:5, 16:9, putar, dan luruskan. Gratis.',
    lead: 'Tentukan lebar dan tingginya, atau potong ke rasio yang kamu butuhkan. Format file tetap sama.',
    heading: 'Cara mengubah ukuran gambar',
    partsTitle: 'Kapan memakai pilihan mana',
    privasi: 'Diolah di browsermu. Gambar tidak dikirim dan tidak disimpan.',
    when: [
      'Banyak situs meminta gambar dengan lebar dan tinggi tertentu, misalnya untuk foto produk, banner, atau unggahan media sosial. Mengubahnya lebih dulu membuat bagian penting tidak terpotong sembarangan.',
      'Tool ini mengatur jumlah piksel. Bila yang dibatasi adalah berat filenya dalam KB, pakai Kompres Gambar.',
    ],
    parts: [
      ['Piksel', 'Isi lebar atau tinggi. Selama rasio terkunci, sisi lainnya dihitung otomatis sehingga gambar tidak gepeng.'],
      ['Persentase', 'Praktis untuk banyak foto dengan ukuran berbeda, karena masing-masing dikecilkan dengan perbandingan yang sama.'],
      ['Rasio potongan', '1:1 dan 4:5 cocok untuk feed, 9:16 untuk story, dan 16:9 untuk sampul video atau presentasi.'],
      ['Luruskan', 'Geser sampai garis cakrawala atau tepi dokumen rata. Sudut kosong otomatis berada di luar potongan.'],
    ],
    steps: [
      'Pilih gambarnya. Potong, putar, dan luruskan tersedia bila hanya ada satu gambar.',
      'Atur potongan dengan menyeret sudutnya, atau pilih salah satu rasio.',
      'Isi ukuran dalam piksel atau pilih persentasenya.',
      'Periksa ukuran hasil yang tertulis, lalu tekan Ubah dan unduh.',
    ],
    faq: [
      ['Bisakah gambar kecil dibuat lebih besar?', 'Bisa, dan kamu akan diberi tahu. Jumlah pikselnya bertambah, tetapi detail yang tidak ada di foto asli tetap tidak muncul.'],
      ['Apakah kualitasnya berubah?', 'PNG disimpan tanpa kompresi yang merusak. JPG dan WebP perlu ditulis ulang, sehingga sedikit detail halus hilang.'],
      ['Mengapa hasilnya tetap berformat sama?', 'Supaya kamu tidak kaget saat mengunggahnya. Untuk berganti format, buka PNG ke JPG atau JPG ke PNG.'],
    ],
  },
  pasfoto: {
    title: 'Pas Foto 2x3, 3x4, 4x6 Siap Cetak',
    desc: 'Buat pas foto 2x3, 3x4, 4x6 cm atau ukuran sendiri pada 300 dpi. Unduh satuan, atau satu lembar 4R dan A4 dengan garis potong. Gratis.',
    lead: 'Potong fotomu ke ukuran yang diminta, lalu unduh satuan atau selembar penuh untuk dicetak.',
    heading: 'Cara membuat pas foto sendiri',
    partsTitle: 'Memilih ukuran dan kertas',
    privasi: 'Diolah di browsermu. Foto tidak dikirim dan tidak disimpan.',
    when: [
      'Pas foto diminta untuk melamar kerja, mendaftar sekolah, dan mengurus kartu anggota. Selama kamu punya foto yang terang dan menghadap depan, ukurannya bisa disiapkan sendiri.',
      'Ikuti ketentuan dari pihak yang meminta, termasuk warna latar dan pakaian. Praktisin hanya memotong foto dan tidak mengganti latarnya.',
    ],
    parts: [
      ['3x4 cm', 'Paling sering diminta untuk lamaran, ijazah, dan formulir pendaftaran.'],
      ['2x3 dan 4x6 cm', 'Yang kecil biasanya untuk kartu, yang besar untuk berkas. Proporsinya sama, jadi satu potongan bisa dipakai keduanya.'],
      ['Lembar 4R', 'Seukuran cetakan foto biasa. Unggah file JPG-nya ke tempat cetak foto dan minta tanpa pembesaran.'],
      ['Lembar A4', 'Untuk printer di rumah. Pakai PDF dan kertas foto, kemudian gunting mengikuti garis tipisnya.'],
    ],
    steps: [
      'Pilih foto dengan wajah yang jelas dan ruang cukup di atas kepala.',
      'Tentukan satu foto atau lembar cetak, beserta ukurannya.',
      'Geser potongan sampai wajah berada di dalam oval bantu.',
      'Tekan tombol Buat, periksa pratinjaunya, lalu unduh.',
    ],
    faq: [
      ['Mengapa muncul peringatan resolusi?', 'Bagian yang dipotong memiliki terlalu sedikit piksel untuk dicetak tajam. Ambil foto dari jarak lebih dekat, atau pakai file asli dari kamera.'],
      ['Bolehkah mencampur beberapa ukuran?', 'Boleh. Isi jumlah tiap ukuran di lembar cetak, dan kamu langsung tahu bila tidak muat.'],
      ['Bisa langsung dipasang di CV?', 'Bisa. Tekan Pakai di CV, dan fotonya terisi di formulir tanpa perlu diunggah lagi.'],
    ],
  },
  kompres: {
    title: 'Kompres Gambar ke 100 KB atau 200 KB',
    desc: 'Perkecil ukuran file JPG, PNG, dan WebP dengan resolusi tetap. Pilih kualitas atau target ukuran, lalu bandingkan sebelum dan sesudah. Gratis.',
    lead: 'File jadi lebih kecil, resolusinya tetap. Pilih kualitasnya atau tentukan target ukurannya.',
    heading: 'Cara memperkecil ukuran file gambar',
    partsTitle: 'Memahami pilihannya',
    privasi: 'Diolah di browsermu. Gambar tidak dikirim dan tidak disimpan.',
    when: [
      'Formulir pendaftaran sering membatasi pas foto dan scan ijazah sampai ukuran tertentu. Foto langsung dari HP biasanya jauh di atasnya, sehingga perlu diperkecil dulu.',
      'Gambar yang ringan juga lebih cepat terkirim lewat email dan lebih cepat terbuka di toko online.',
    ],
    parts: [
      ['Tingkat kualitas', 'Tinggi untuk dicetak, Seimbang untuk dipakai sehari-hari, Kecil bila yang penting hemat kuota.'],
      ['Target ukuran', 'Praktisin mencari kualitas terbaik yang masih muat. Target 200 KB berarti hasilnya tidak lebih dari 200.000 byte.'],
      ['PNG dan transparansi', 'Bagian tembus pandang dipertahankan. Pada pilihan Tinggi, semua piksel sama persis; pilihan lain mengurangi jumlah warna.'],
      ['Format WebP', 'Muncul bila browsermu bisa membuatnya. Cocok untuk situs web, tetapi sebagian formulir hanya menerima JPG.'],
    ],
    steps: [
      'Pilih gambar JPG, PNG, atau WebP yang mau diperkecil.',
      'Tentukan caranya: lewat kualitas atau target ukuran.',
      'Tekan Kompres, lalu geser garis di gambar untuk membandingkan.',
      'Bila targetnya belum tercapai, putuskan apakah resolusinya boleh dikurangi.',
    ],
    faq: [
      ['Mengapa target saya tidak tercapai?', 'Gambar beresolusi besar butuh ruang. Daripada merusak gambarnya, alat ini memberi tahu dan menawarkan resolusi yang muat.'],
      ['Kenapa ada file yang tidak mengecil?', 'Mungkin gambarnya sudah pernah dikompres. Isi aslinya dipertahankan supaya tidak rusak percuma.'],
      ['Bolehkah mengompres berkali-kali?', 'Sebaiknya tidak. Detail yang hilang menumpuk, jadi mulailah selalu dari file asli, bukan dari hasil sebelumnya.'],
    ],
  },
  kompresvideo: {
    title: 'Kompres Video MP4 dan MOV Online',
    desc: 'Perkecil ukuran video MP4, MOV, atau WebM dengan resolusi tetap, atau tentukan target seperti 16 MB. Diolah di browser, videonya tidak dikirim.',
    lead: 'Video jadi lebih ringan dengan resolusi tetap. Pilih kualitasnya, atau tentukan ukuran paling besarnya.',
    heading: 'Cara memperkecil ukuran video',
    partsTitle: 'Arti setiap pilihan',
    privasi: 'Diolah di browsermu. Video tidak dikirim dan tidak disimpan.',
    when: [
      'Rekaman HP cepat sekali membengkak. Satu menit video 4K bisa mencapai ratusan megabyte, padahal lampiran email dan formulir unggah punya batas.',
      'Mengompres menulis ulang gambarnya dengan data yang lebih sedikit. Sebagian detail pasti terbuang, jadi file aslinya perlu tetap kamu simpan.',
    ],
    parts: [
      ['Tinggi, Seimbang, Kecil', 'Tinggi untuk diputar di layar besar. Seimbang untuk dikirim ke klien. Kecil untuk sekadar ditonton di HP.'],
      ['Target dalam MB', 'Hasilnya tidak akan melewati angka itu. Bila terlalu kecil untuk panjang videomu, kamu diberi tahu angka terendah yang masih layak.'],
      ['Resolusi', 'Tidak berubah kecuali kamu memilih 1080p, 720p, atau 480p.'],
      ['Suara', 'Disalin utuh bila sudah AAC. Format lain diubah supaya bisa diputar di mana saja.'],
    ],
    steps: [
      'Pilih satu video dari galeri atau folder.',
      'Atur kualitas atau targetnya, kemudian baca perkiraan hasilnya.',
      'Tekan Kompres Video dan biarkan tabnya terbuka.',
      'Putar hasilnya dari awal sampai akhir sebelum mengunduh.',
    ],
    faq: [
      ['Berapa lama prosesnya?', 'Tergantung perangkat, panjang, dan resolusinya. Sisa waktunya tampil selama proses, dan HP biasanya lebih lambat daripada laptop.'],
      ['Mengapa video HDR ditolak?', 'Warna HDR perlu diolah khusus. Bila dipaksakan, gambarnya menjadi pucat. Potong Video dengan Cepat tetap bisa dipakai karena warnanya tidak disentuh.'],
      ['Kenapa video saya tidak diperkecil?', 'Video dari aplikasi chat umumnya sudah dikompres. Aslinya dipertahankan karena hasil barunya tidak akan lebih hemat.'],
    ],
  },
  potongvideo: {
    title: 'Potong Video Tanpa Kompres Ulang',
    desc: 'Potong video MP4, MOV, atau WebM di browser. Pilih awal dan akhirnya, lalu simpan dengan kualitas asli atau tepat di waktu yang kamu mau.',
    lead: 'Tentukan awal dan akhirnya, lalu simpan bagian yang kamu perlukan saja.',
    heading: 'Cara memotong video di browser',
    partsTitle: 'Memilih cara memotong',
    privasi: 'Diolah di browsermu. Video tidak dikirim dan tidak disimpan.',
    when: [
      'Sering kali hanya sebagian rekaman yang berguna: satu jawaban dari wawancara, satu demo dari rapat panjang, atau bagian tanpa goyangan di awal.',
      'Membuang sisanya juga cara termudah membuat file lebih kecil, karena gambar yang tersisa tidak perlu disentuh sama sekali.',
    ],
    parts: [
      ['Cepat, kualitas asli', 'Data videonya disalin, bukan dibuat ulang. Selesai dalam hitungan detik, bahkan untuk rekaman panjang.'],
      ['Mengapa awalnya bergeser', 'Video hanya menyimpan gambar utuh sesekali, dan di antaranya cuma perubahan. Pemotongan tanpa kompres ulang harus dimulai dari gambar utuh, sehingga titik sebenarnya ditampilkan sebelum kamu menekan tombol.'],
      ['Tepat', 'Dimulai persis di waktu pilihanmu. Prosesnya lebih lama dan ada sedikit detail yang hilang, jadi pakai hanya bila beberapa detik tambahan di awal memang mengganggu.'],
    ],
    steps: [
      'Buka videonya, lalu putar sampai bagian yang kamu cari.',
      'Tekan Pakai posisi video untuk menandai awal dan akhir, atau ketik waktunya.',
      'Periksa keterangan hasil di bawah geseran.',
      'Tekan Potong Video, putar hasilnya, kemudian unduh.',
    ],
    faq: [
      ['Apakah bisa membuang bagian tengah?', 'Belum. Alat ini mengambil satu bagian utuh dari awal sampai akhir pilihanmu.'],
      ['Apakah video HDR bisa dipotong?', 'Bisa dengan Cepat, dan warnanya ikut apa adanya. Pilihan Tepat menolaknya supaya warnanya tidak rusak.'],
      ['Mengapa pratinjaunya gelap atau tidak muncul?', 'Browsermu mungkin tidak mengenal format videonya. Waktunya masih bisa diketik, dan pemotongan cepat tetap berjalan.'],
    ],
  },
  ambilaudio: {
    title: 'Ambil Audio dari Video: M4A dan WAV',
    desc: 'Pisahkan suara dari video MP4, MOV, atau WebM menjadi M4A atau WAV. Suara AAC disalin tanpa dikompres ulang, langsung di browsermu.',
    lead: 'Simpan suaranya saja, tanpa gambar. Suara asli disalin apa adanya bila formatnya memungkinkan.',
    heading: 'Cara mengambil suara dari video',
    partsTitle: 'M4A atau WAV',
    privasi: 'Diolah di browsermu. Video dan suaranya tidak dikirim dan tidak disimpan.',
    when: [
      'Rekaman rapat atau kuliah sering cukup didengarkan. File suaranya jauh lebih ringan daripada videonya, dan bisa diputar sambil layar HP terkunci.',
      'Kamu juga membutuhkannya saat mau membuat transkrip, atau merapikan suara di aplikasi penyunting tanpa membuka videonya.',
    ],
    parts: [
      ['M4A', 'Pilihan untuk didengarkan dan dibagikan. Video dari HP hampir selalu memakai suara AAC, dan suara itulah yang dipindahkan tanpa diolah lagi.'],
      ['WAV', 'Pilihan untuk disunting. Tidak ada kompresi, sehingga filenya besar: rekaman setengah jam bisa melebihi 300 MB.'],
      ['Video WebM', 'Suaranya biasanya Opus atau Vorbis. Untuk M4A, suara itu dikompres ulang ke AAC, dan kamu diberi tahu di layar sebelum prosesnya dimulai.'],
    ],
    steps: [
      'Masukkan video yang suaranya mau diambil.',
      'Tentukan M4A atau WAV sesuai keperluanmu.',
      'Klik Ambil Audio, lalu dengarkan hasilnya.',
      'Unduh ke perangkatmu, atau bagikan langsung dari HP.',
    ],
    faq: [
      ['Mengapa tidak ada pilihan MP3?', 'Mengubah AAC ke MP3 menurunkan kualitasnya sekali lagi. M4A bisa diputar di HP dan komputer mana pun yang masih umum dipakai.'],
      ['Mengapa video saya disebut tanpa suara?', 'Tangkapan layar dan gerak lambat kadang direkam tanpa mikrofon. Di file seperti itu memang tidak ada trek suaranya.'],
      ['Bagaimana dengan suara spasial iPhone?', 'Yang diambil adalah trek stereo biasa di file yang sama. Trek spasialnya belum bisa dibaca browser, jadi tidak ikut disimpan.'],
    ],
  },
  aturpdf: {
    title: 'Atur PDF: Pisah, Putar, dan Hapus Halaman',
    desc: 'Rapikan PDF dengan melihat gambar kecil tiap halamannya: putar, hapus, urutkan, atau pisahkan menjadi beberapa file. Tanpa kompres ulang.',
    lead: 'Lihat semua halamannya, rapikan susunannya, lalu simpan sebagai satu PDF atau beberapa file.',
    heading: 'Cara mengatur halaman PDF',
    partsTitle: 'Pilihan cara menyimpan',
    privasi: 'Diolah di browsermu. PDF dan sandinya tidak dikirim dan tidak disimpan.',
    when: [
      'Hasil scan sering berisi lembar yang terbalik, halaman kosong, atau urutan yang tertukar. Semuanya bisa dibereskan tanpa memindai ulang.',
      'Pakai juga saat penerima hanya meminta sebagian isi, misalnya halaman tanda tangan dari kontrak yang panjang.',
    ],
    parts: [
      ['Satu PDF', 'Semua halaman yang tersisa disimpan dalam susunan barunya.'],
      ['Halaman terpilih', 'Hanya yang kamu centang yang masuk ke file baru.'],
      ['Per rentang', 'Tulis 1-3, 4-6 untuk mendapat dua file. Nomornya mengikuti urutan yang terlihat di layar, bukan nomor yang tercetak di kertas.'],
      ['Tiap beberapa halaman', 'Cocok untuk tumpukan formulir yang dipindai sekaligus, misalnya dua lembar per orang.'],
      ['Satu file per halaman', 'Setiap lembar menjadi PDF sendiri, dan semuanya bisa diunduh dalam satu ZIP.'],
    ],
    steps: [
      'Pilih satu PDF, dan isi sandinya bila diminta.',
      'Ketuk halaman yang ingin diubah. Tahan Shift untuk memilih beberapa halaman berurutan.',
      'Putar, hapus, atau pindahkan dengan tombol di atas gambar. Di komputer, halaman juga bisa diseret.',
      'Tentukan cara menyimpannya, klik Buat PDF, dan periksa hasilnya.',
    ],
    faq: [
      ['Bagaimana kalau salah menghapus?', 'Tekan Urungkan. PDF di perangkatmu tidak pernah diubah, karena hasilnya selalu berupa file baru.'],
      ['Apakah tautan di dalamnya masih berfungsi?', 'Tautan ke situs web tetap ada. Tautan ke halaman lain ikut bila halaman tujuannya berada di file yang sama.'],
      ['Mengapa gambar kecilnya berbeda dari aplikasi lain?', 'Font yang tidak disertakan di dalam PDF diganti font serupa di layar. Hasilnya tidak terpengaruh, sebab halaman disalin apa adanya.'],
    ],
  },
  pdfgambar: {
    title: 'PDF ke JPG dan PNG: Ubah Halaman',
    desc: 'Ubah tiap halaman PDF menjadi JPG atau PNG pada 150, 300, atau 600 dpi. Unduh satu per satu atau sekaligus dalam ZIP, langsung di browsermu.',
    lead: 'Jadikan halaman PDF sebagai gambar yang siap dikirim, diunggah, atau dimasukkan ke presentasi.',
    heading: 'Cara mengubah PDF menjadi gambar',
    partsTitle: 'Memilih ketajaman dan format',
    privasi: 'Diolah di browsermu. PDF, sandi, dan gambarnya tidak dikirim dan tidak disimpan.',
    when: [
      'Beberapa situs hanya menerima JPG, dan pesan bergambar lebih cepat dibaca daripada lampiran. Di situ halaman PDF perlu berubah bentuk.',
      'Berguna untuk membagikan sertifikat di media sosial, menempelkan brosur ke slide, atau mengirim satu lembar tagihan lewat chat.',
    ],
    parts: [
      ['150 dpi', 'Lembar A4 menjadi sekitar 1.240 x 1.754 px. Cukup untuk dibaca di layar HP dan laptop.'],
      ['300 dpi', 'Kebutuhan cetak pada umumnya. Pilih ini bila gambarnya akan dicetak lagi seukuran kertas aslinya.'],
      ['600 dpi', 'Untuk garis tipis dan tulisan sangat kecil. Prosesnya paling lama dan filenya paling besar.'],
      ['JPG atau PNG', 'JPG hemat ukuran untuk halaman berfoto. PNG menjaga tepi huruf dan garis tetap bersih.'],
    ],
    steps: [
      'Masukkan satu PDF. Yang bersandi akan meminta sandinya.',
      'Tulis halaman yang diperlukan, atau biarkan kosong untuk mengambil semuanya.',
      'Tentukan format dan ketajamannya, lalu klik Ubah.',
      'Buka gambarnya untuk memastikan semua tulisan terbaca, kemudian unduh.',
    ],
    faq: [
      ['Mengapa satu halaman dinyatakan gagal?', 'Kertas besar seperti A3 atau poster bisa melewati batas 50 MP pada 600 dpi. Praktisin memberitahumu, bukan mengecilkannya diam-diam. Turunkan ketajamannya untuk halaman itu.'],
      ['Apakah gambar bisa lebih tajam dari PDF-nya?', 'Teks dan garis mengikuti ketajaman yang dipilih. Foto di dalam PDF tidak bertambah detailnya walau dpi dinaikkan.'],
      ['Apakah isian formulir ikut terlihat?', 'Ya, selama isian itu memang tampil di PDF aslinya.'],
    ],
  },
  kecilpdf: {
    title: 'Kompres PDF: Perkecil Hasil Scan',
    desc: 'Perkecil ukuran PDF dengan mengompres gambarnya saja. Teks tetap bisa dipilih dan dicari, dan prosesnya berjalan di browsermu.',
    lead: 'Kecilkan PDF yang terlalu berat untuk email atau formulir unggah, tanpa mengubah teksnya menjadi gambar.',
    heading: 'Cara memperkecil ukuran PDF',
    partsTitle: 'Memilih kualitas',
    privasi: 'Dikompres di browsermu. PDF dan sandinya tidak dikirim dan tidak disimpan.',
    when: [
      'PDF menjadi berat hampir selalu karena foto dan hasil scan. Satu lembar yang dipindai berwarna bisa lebih besar dari seratus halaman ketikan.',
      'Pakai saat lampiran ditolak email, atau situs pendaftaran membatasi ukuran unggahan. Penerima pun lebih cepat membukanya di HP dengan sinyal lemah.',
    ],
    parts: [
      ['Tinggi', 'Untuk dokumen yang akan dicetak lagi. Pengurangannya paling sedikit.'],
      ['Seimbang', 'Cocok untuk sebagian besar scan KTP, ijazah, dan surat yang dibaca di layar.'],
      ['Kecil', 'Untuk batas unggah yang ketat. Tulisan sangat kecil di hasil scan bisa mulai kabur.'],
      ['Yang tidak disentuh', 'Teks, garis, tautan, formulir, daftar isi, scan hitam putih, dan gambar berwarna cetak CMYK.'],
    ],
    steps: [
      'Pilih PDF yang ingin dikecilkan.',
      'Mulai dari Seimbang, lalu klik Kompres PDF.',
      'Buka hasilnya dan perbesar bagian yang tulisannya paling kecil.',
      'Bila masih terlalu besar, ulangi dari file asli dengan kualitas Kecil.',
    ],
    faq: [
      ['Mengapa PDF saya tidak mengecil?', 'Kalau isinya hanya ketikan, atau gambarnya sudah pernah dikompres, tidak ada lagi yang bisa dikurangi. Praktisin memberitahumu dan file asli tetap dipakai.'],
      ['Bisakah menentukan target seperti 200 KB?', 'Belum. Hasilnya bergantung pada jumlah halaman dan isi gambarnya, jadi bandingkan ketiga pilihan.'],
      ['Bolehkah mengompres hasil yang sudah dikompres?', 'Sebaiknya jangan. Setiap pengulangan mengurangi detail gambar, sedangkan ukurannya hampir tidak berubah. Selalu mulai lagi dari file asli.'],
    ],
  },
  nomorpdf: {
    title: 'Nomor Halaman dan Watermark PDF',
    desc: 'Beri nomor halaman atau watermark teks dan logo pada PDF. Atur posisi, format, dan angka awalnya sambil melihat pratinjau di browsermu.',
    lead: 'Beri nomor pada tiap lembar, atau tandai dokumen dengan tulisan dan logomu.',
    heading: 'Cara memberi nomor dan watermark',
    partsTitle: 'Pengaturan yang tersedia',
    privasi: 'Diolah di browsermu. PDF, sandi, dan logonya tidak dikirim dan tidak disimpan.',
    when: [
      'Laporan, proposal, dan kontrak lebih mudah dibahas bila setiap lembarnya bernomor: cukup sebut angkanya, semua orang membuka bagian yang sama.',
      'Watermark memberi tahu status berkas. Tulisan DRAFT mencegah versi lama dianggap final, dan nama usaha di latar brosur menunjukkan asalnya.',
    ],
    parts: [
      ['Posisi', 'Enam tempat di tepi atas dan bawah. Lembar yang dipindai miring atau mendatar tetap mendapat nomor di sisi yang terlihat.'],
      ['Format', 'Angka saja, berapit strip, atau lengkap seperti Halaman 2 dari 10.'],
      ['Angka awal', 'Isi 15 bila dokumen ini sambungan dari berkas yang berhenti di lembar 14.'],
      ['Tanpa nomor di sampul', 'Penomoran dimulai dari lembar kedua, dan jumlah totalnya ikut menyesuaikan.'],
      ['Tulisan atau logo', 'Diletakkan miring, mendatar, atau berulang memenuhi lembar. Kepekatan rendah menjaga isinya tetap terbaca.'],
    ],
    steps: [
      'Masukkan PDF, lalu tentukan yang ingin ditambahkan.',
      'Sesuaikan pilihannya sambil melihat pratinjau di sampingnya.',
      'Pindah ke beberapa halaman lain untuk memastikan tidak ada tulisan yang tertutup.',
      'Klik Buat PDF dan unduh hasilnya.',
    ],
    faq: [
      ['Apakah teks aslinya masih bisa dipilih?', 'Bisa. Isi halaman tidak diubah menjadi gambar; tanda baru hanya ditulis di atasnya.'],
      ['Mengapa ada huruf yang ditolak?', 'Font bawaan PDF hanya memuat huruf Latin. Untuk aksara lain atau emoji, buat sebagai gambar dan pakai pilihan Logo.'],
      ['Bisakah tandanya dihapus lagi?', 'Tidak lewat tool ini. Simpan berkas asalnya bila suatu saat perlu versi bersih.'],
    ],
  },
  kuncipdf: {
    title: 'Kunci PDF dengan Sandi AES-256',
    desc: 'Pasang sandi AES-256 pada PDF, atau lepas sandi dari PDF yang sandinya kamu tahu. Dikerjakan di browsermu tanpa mengunggah file.',
    lead: 'Pasang sandi sebelum mengirim slip gaji, kontrak, atau data pribadi.',
    heading: 'Cara mengunci PDF dan melepas sandinya',
    partsTitle: 'Yang perlu diketahui',
    privasi: 'Dikunci di browsermu. PDF dan sandinya tidak dikirim dan tidak disimpan.',
    when: [
      'Lampiran email bisa salah alamat atau diteruskan ke orang lain. Dengan sandi, berkas yang nyasar tidak langsung terbaca.',
      'Cocok untuk slip gaji, hasil pemeriksaan, salinan KTP, dan perjanjian yang hanya boleh dilihat pihak tertentu.',
    ],
    parts: [
      ['Enkripsi', 'AES-256 sesuai standar PDF 2.0. Seluruh isi diacak, bukan sekadar ditandai terkunci.'],
      ['Kekuatan sandi', 'Enkripsinya tidak menolong bila sandinya mudah ditebak. Hindari nama, nomor HP, dan tanggal lahir.'],
      ['Melepas sandi', 'Setelah sandi lamanya cocok, pilih Lepas sandi untuk membuat salinan yang terbuka bagi siapa saja.'],
      ['Izin cetak dan salin', 'Setelah dibuka, penerima bebas mencetak dan menyalin. Batasan semacam itu gampang dilewati, jadi tidak ditawarkan di sini.'],
      ['Aplikasi pembaca', 'Pembaca PDF yang masih diperbarui umumnya mendukungnya. Aplikasi yang sangat lama mungkin gagal membuka.'],
    ],
    steps: [
      'Pilih PDF yang ingin dilindungi.',
      'Ketik sandi baru dua kali. Tampilkan bila ingin memastikan ejaannya.',
      'Catat sandinya di tempat aman, lalu klik Kunci PDF.',
      'Unduh, coba buka sekali, kemudian kirim sandinya lewat jalur lain, misalnya telepon.',
    ],
    faq: [
      ['Bagaimana kalau sandinya lupa?', 'Tidak ada jalan pintas dan tidak ada salinan sandi. Kunci ulang dari berkas aslinya, jadi jangan menghapus yang asli.'],
      ['Bisakah melepas sandi yang tidak kuketahui?', 'Tidak. Tool ini tidak menebak sandi: kamu harus mengetik yang benar lebih dulu, dan PDF yang dibatasi pemiliknya ditolak.'],
      ['Apakah formulir di dalamnya tetap bisa diisi?', 'Ya, isi dan formulirnya tidak diubah. Tanda tangan digital perlu dibubuhkan ulang karena berkasnya ditulis kembali.'],
    ],
  },
  zip: {
    title: 'Buat dan Buka File ZIP Online',
    desc: 'Kumpulkan berkas dalam satu ZIP, atau lihat isi arsip dan unduh yang perlu saja. Nama mencurigakan ditandai, dan file tidak diunggah.',
    lead: 'Bungkus banyak berkas untuk sekali kirim, atau intip isi ZIP sebelum mengambilnya.',
    heading: 'Cara membuat dan membuka ZIP',
    partsTitle: 'Perlindungan saat membuka',
    privasi: 'Dibaca di browsermu. File di dalam dan di luar ZIP tidak dikirim dan tidak disimpan.',
    when: [
      'Formulir unggah kadang hanya menerima satu lampiran, sedangkan syaratnya belasan berkas. Satu ZIP menyelesaikannya, dan penerima mendapat semuanya sekaligus tanpa ada yang tertinggal.',
      'Sebaliknya, HP tidak selalu punya aplikasi pembuka arsip. Di sini kamu bisa melihat daftar isinya dan mengambil satu berkas saja.',
    ],
    parts: [
      ['Program tersembunyi', 'Berkas seperti undangan.pdf.apk ditandai merah, sebab nama gandanya sering dipakai menipu.'],
      ['Bom ZIP', 'Arsip kecil yang membengkak tidak wajar dihentikan sebelum memenuhi memori.'],
      ['Nama yang menunjuk ke luar', 'Awalan seperti ../ dibuang, sehingga berkas tidak bisa diarahkan ke folder lain.'],
      ['Isi rusak', 'Setiap berkas dicocokkan dengan catatan di arsipnya. Yang berbeda tidak diserahkan kepadamu.'],
    ],
    steps: [
      'Tentukan Buat ZIP atau Buka ZIP.',
      'Untuk membuat, masukkan semua berkasnya, beri nama, lalu klik Buat ZIP.',
      'Untuk membuka, pilih arsipnya dan tunggu daftar isinya muncul.',
      'Baca tanda peringatan bila ada, baru unduh yang kamu butuhkan.',
    ],
    faq: [
      ['Mengapa ukurannya hampir tidak berkurang?', 'Foto, video, dan PDF sudah dipadatkan sejak awal. ZIP paling terasa untuk teks dan data mentah.'],
      ['Kenapa RAR dan ZIP bersandi ditolak?', 'Keduanya memakai cara berbeda yang belum didukung. Buka dengan aplikasi di komputermu, atau minta pengirim membuat ZIP biasa.'],
      ['Apakah ini memeriksa virus?', 'Tidak. Tandanya hanya melihat jenis berkas. Pakai antivirus bila kamu meragukan pengirimnya, dan jangan menjalankan program yang tidak kamu minta.'],
    ],
  },
  gabungpdf: {
    title: 'Gabung PDF: Satukan PDF dan Gambar',
    desc: 'Satukan beberapa PDF, JPG, dan PNG menjadi satu file. Pilih halamannya, atur urutannya, dan buka PDF bersandi. Semua diolah di browsermu.',
    lead: 'Satukan CV, surat lamaran, dan hasil scan menjadi satu file dengan urutan yang kamu tentukan.',
    heading: 'Cara menggabungkan file PDF',
    partsTitle: 'Contoh susunan berkas lamaran',
    privasi: 'Diolah di browsermu. File dan sandinya tidak dikirim dan tidak disimpan.',
    when: [
      'Banyak lowongan hanya menyediakan satu kolom unggah. Dengan satu file, perekrut membuka berkasmu sesuai urutan yang kamu mau.',
      'Cocok juga untuk menyatukan penawaran dengan brosur, atau laporan bulanan dengan bukti transaksinya.',
    ],
    parts: [
      ['1. Surat lamaran', 'Taruh paling depan karena menjelaskan posisi yang kamu tuju.'],
      ['2. CV', 'Buat di Praktisin, lalu tekan Gabung dengan PDF Lain di dialog setelah mengunduh. Filenya langsung masuk daftar.'],
      ['3. Ijazah dan transkrip', 'Boleh berupa foto JPG. Setiap gambar menjadi satu halaman A4.'],
      ['4. Sertifikat pendukung', 'Bila filenya panjang, tulis halaman yang perlu saja, misalnya 1-3, 5.'],
    ],
    steps: [
      'Masukkan file PDF dan gambar, minimal dua.',
      'Isi sandi pada baris yang memintanya, dan pilih halaman bila tidak semuanya diperlukan.',
      'Pindahkan baris ke atas atau ke bawah, kemudian beri nama hasilnya.',
      'Klik Gabung. Cek setiap halaman sebelum mengirimnya.',
    ],
    faq: [
      ['Apakah tulisan dan gambarnya menjadi buram?', 'Tidak. Halaman disalin utuh, sehingga teks masih bisa dicari dan foto di dalamnya tidak dikompres lagi.'],
      ['Bagaimana dengan formulir dan tanda tangan digital?', 'Isian formulir tetap terlihat tetapi tidak bisa diubah lagi. Tanda tangan digital hanya tersisa gambarnya, jadi sertakan file asli bila penerima perlu memeriksanya.'],
      ['Mengapa PDF saya ditolak?', 'Biasanya karena filenya rusak atau pemiliknya membatasi penggunaannya. Praktisin tidak membuka batasan itu; mintalah versi yang bebas dari pembuatnya.'],
    ],
  },
};

export const toolGuideOf = (id: string): ToolGuideText => {
  const g = TOOL_GUIDES[id];
  if (!g) throw new Error(`Tool "${id}" belum punya panduan di lib/tools/guides.ts`);
  return g;
};
