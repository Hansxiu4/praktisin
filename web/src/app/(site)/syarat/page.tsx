import type { Metadata } from 'next';
import { InfoPage } from '@/components/InfoPage';
import { BASE_PATH, og } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Syarat dan Ketentuan',
  description: 'Syarat dan ketentuan penggunaan Praktisin, generator dokumen online.',
  alternates: { canonical: '/syarat/' },
  openGraph: og({ title: 'Syarat dan Ketentuan di Praktisin', url: '/syarat/' }),
};

export default function Page() {
  return (
    <InfoPage title="Syarat dan Ketentuan">
      <p className="lead">Dengan memakai Praktisin, kamu setuju menggunakannya secara wajar dan sesuai hukum yang berlaku.</p>
      <h2>Isi dokumen</h2>
      <p>Kamu bertanggung jawab atas kebenaran data, angka, dan pernyataan di dalam dokumen yang kamu buat. Periksa kembali setiap dokumen sebelum dikirim atau ditandatangani.</p>
      <h2>Hasil tools</h2>
      <p>Cocokkan hasil Terbilang Rupiah dengan nominal aslinya sebelum menyalinnya ke kuitansi, invoice, atau cek.</p>
      <p>Coba buka link WhatsApp sebelum membagikannya. Praktisin memeriksa penulisan nomor, bukan apakah nomor itu terdaftar atau milik siapa. Praktisin tidak berafiliasi dengan WhatsApp. Jangan memakai link untuk mengirim pesan massal yang tidak diminta atau menyamar sebagai pihak lain.</p>
      <p>Pindai QR dengan HP sebelum mencetaknya, dan pastikan tujuannya benar. Bagikan sandi WiFi dan pasang logo hanya bila kamu berhak melakukannya. Jangan membuat QR yang mengarahkan orang ke halaman penipuan atau berkas berbahaya.</p>
      <p>Pilih hanya gambar yang berhak kamu pakai. Periksa hasil PNG ke JPG, JPG ke PNG, HEIC ke JPG, DNG ke JPG, Kompres Gambar, Ubah Ukuran Gambar, Pas Foto, dan Gambar ke PDF sebelum mengirim atau mencetaknya, lalu simpan file aslinya: Praktisin tidak punya salinannya. Warna foto DNG bisa berbeda dari aplikasi kameramu. Untuk pas foto, ikuti ketentuan dari pihak yang memintanya; Praktisin tidak memeriksa apakah fotomu memenuhi syarat. Lokasi dan info kamera dibuang dari hasil, tetapi kamu tetap perlu memeriksa apa yang terlihat di gambar.</p>
      <p>Di Kompres Video, Potong Video, dan Ambil Audio, pakai hanya video yang berhak kamu olah. Kompres Video dan potongan Tepat membuang sebagian data gambar, dan potongan Cepat bisa dimulai sedikit lebih awal dari pilihanmu. Putar hasilnya sampai selesai sebelum menghapus video asli.</p>
      <p>Di Gabung PDF, pakai hanya file yang boleh kamu gabungkan dan sandi yang memang diberikan kepadamu. PDF yang dibatasi pemiliknya ditolak, dan batasannya tidak dibuka. Tanda tangan digital tidak berlaku lagi di hasil gabungan, isian formulir tidak bisa diubah lagi, dan hasilnya tidak bersandi. Periksa jumlah serta urutan halamannya sebelum dikirim, dan simpan file aslinya.</p>
      <p>Ketentuan yang sama berlaku di Atur PDF dan PDF ke Gambar. Bandingkan hasilnya dengan PDF asli sebelum memakainya: font yang tidak disertakan di dalam PDF bisa tampil berbeda di gambar.</p>
      <p>Pakai Sertifikat Massal hanya untuk kegiatan yang kamu selenggarakan atau yang memberimu izin. Periksa nama, nomor, dan gelar sebelum membagikannya. Praktisin tidak memeriksa kebenaran isi atau keabsahan sertifikat.</p>
      <p>Kompres PDF membuang sebagian detail gambar di dalam PDF. Periksa tulisan kecil pada hasil scan, dan simpan file aslinya, terutama untuk dokumen resmi. Tanda tangan digital di dalam PDF tidak berlaku lagi setelah filenya ditulis ulang.</p>
      <p>Untuk Nomor dan Watermark PDF, Kunci PDF, serta Buat dan Buka ZIP: pasang watermark atau logo hanya bila kamu berhak memakainya, dan simpan sandi PDF di tempat aman karena Praktisin tidak bisa memulihkannya. Lepas sandi hanya dari PDF yang memang boleh kamu buka tanpa sandi: kamu harus memasukkan sandinya lebih dulu, PDF yang dibatasi pemiliknya ditolak, dan hasilnya bisa dibuka siapa pun. Watermark tidak mencegah orang menyalin isi dokumen. Tanda peringatan di Buka ZIP hanya melihat jenis file dan tidak menggantikan antivirus.</p>
      <h2>Penggunaan yang tidak diperbolehkan</h2>
      <ul>
        <li>Membuat dokumen palsu atau dokumen yang mengatasnamakan pihak lain tanpa izin.</li>
        <li>Memakai logo atau tanda tangan milik orang lain tanpa hak.</li>
      </ul>
      <h2>Bukan nasihat profesional</h2>
      <p>Template menyediakan format umum dan bukan nasihat hukum, pajak, atau akuntansi. Kebutuhan khusus, seperti faktur pajak resmi, harus mengikuti ketentuan instansi terkait.</p>
      <h2>Pustaka pihak ketiga</h2>
      <p>Praktisin memakai pustaka sumber terbuka. HEIC ke JPG memakai libheif, yang berlisensi LGPL v3. Baca <a href={`${BASE_PATH}/licenses/LGPL-libheif.txt`}>lisensi libheif</a>. Tool video memakai Mediabunny (MPL 2.0) dan, di browser yang tidak bisa membuat suara AAC, encoder AAC dari FFmpeg yang berlisensi LGPL v2.1. Baca <a href={`${BASE_PATH}/licenses/LGPL-ffmpeg.txt`}>lisensi FFmpeg</a> dan <a href={`${BASE_PATH}/licenses/THIRD_PARTY_LICENSES.txt`}>daftar lisensi lainnya</a>.</p>
      <h2>Ketersediaan</h2>
      <p>Fitur dapat berubah seiring pengembangan produk.</p>
    </InfoPage>
  );
}
