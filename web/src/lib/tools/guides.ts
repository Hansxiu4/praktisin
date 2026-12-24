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
};

export const toolGuideOf = (id: string): ToolGuideText => {
  const g = TOOL_GUIDES[id];
  if (!g) throw new Error(`Tool "${id}" belum punya panduan di lib/tools/guides.ts`);
  return g;
};
