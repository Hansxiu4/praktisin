import type { Metadata } from 'next';
import Link from 'next/link';
import { DraftPanel } from '@/components/DraftPanel';
import { InfoPage } from '@/components/InfoPage';
import { og } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Kebijakan Privasi',
  description: 'Dokumen disusun di dalam browsermu. Isi formulir, logo, dan tanda tangan tidak dikirim ke server Praktisin.',
  alternates: { canonical: '/privasi/' },
  openGraph: og({ title: 'Kebijakan Privasi di Praktisin', url: '/privasi/' }),
};

export default function Page() {
  return (
    <InfoPage title="Kebijakan Privasi">
      <p className="lead">Dokumen disusun di dalam browsermu. Isi formulir, logo, dan tanda tangan tidak dikirim ke server Praktisin.</p>
      <h2>Data yang diproses</h2>
      <ul>
        <li>Isi formulir dan gambar yang kamu unggah dipakai untuk menampilkan pratinjau dan membuat PDF di perangkatmu.</li>
        <li>Draf hanya tersimpan bila kamu menekan “Simpan Draf”. Kamu bisa menyimpan banyak draf untuk tiap jenis dokumen; semuanya berada di penyimpanan browser ini (IndexedDB) dan tidak tersedia di perangkat lain. Daftarnya ada di halaman <Link className="lnk" style={{ display: 'inline', textDecoration: 'underline' }} href="/draf/">Draf Saya</Link>.</li>
        <li>Draf dari versi Praktisin sebelumnya (satu draf per jenis dokumen di penyimpanan lokal) disalin ke penyimpanan draf yang baru. Salinan lamanya tetap disimpan di penyimpanan lokal sebagai cadangan, ditambah satu penanda bahwa penyalinan sudah selesai.</li>
        <li>Penyimpanan lokal juga menyimpan draf mana yang terakhir kamu buka untuk tiap jenis dokumen, serta format unduhan terakhir per jenis dokumen (misalnya PDF atau JPG) agar pilihan yang sama muncul lagi.</li>
        <li>Angka yang kamu ketik di Terbilang Rupiah diolah di browsermu. Angka itu tidak dikirim, tidak disimpan, dan hilang saat halamannya ditutup.</li>
        <li>Nomor dan pesan di Link WhatsApp diolah di browsermu dan tidak disimpan. Keduanya tertulis di dalam link yang dibuat, jadi WhatsApp menerimanya saat kamu menekan “Buka WhatsApp”, dan siapa pun yang mendapat link itu bisa membacanya.</li>
        <li>Isi QR Code, termasuk sandi WiFi dan logo, diolah di browsermu. Semuanya tidak dikirim, tidak disimpan, dan hilang saat halamannya ditutup. Isinya tertulis di dalam gambar QR, jadi siapa pun yang memindainya bisa membacanya.</li>
        <li>Gambar yang kamu pilih di PNG ke JPG, JPG ke PNG, HEIC ke JPG, DNG ke JPG, Kompres Gambar, Ubah Ukuran Gambar, Pas Foto, dan Gambar ke PDF diolah di memori browsermu. File dan namanya tidak dikirim, tidak disimpan di IndexedDB atau penyimpanan lokal, dan hilang saat halamannya ditutup. Lokasi GPS, info kamera, dan komentar di dalam foto tidak ikut ke file hasil. Yang terlihat di gambar, seperti wajah atau alamat, tetap ada. Pembuka HEIC dan DNG diunduh dari situs ini saat dibutuhkan; fotonya tetap tidak dikirim. Pas foto baru masuk ke formulir CV bila kamu menekan Pakai di CV, dan tersimpan bersama draf CV hanya bila kamu menyimpannya.</li>
        <li>Video yang kamu pilih di Kompres Video, Potong Video, dan Ambil Audio dibaca sedikit demi sedikit oleh browsermu. Video, suara, dan namanya tidak dikirim, tidak disimpan di IndexedDB atau penyimpanan lokal, dan hilang saat halamannya ditutup. Selama tab terbuka, browser bisa menaruh hasil yang besar di berkas sementaranya sendiri. Lokasi, tanggal rekam, dan info kamera tidak ikut ke file hasil. Yang terlihat dan terdengar di video tetap ada.</li>
        <li>PDF dan gambar yang kamu pilih di Gabung PDF juga hanya diolah di browsermu. Daftar filenya bertahan di memori selama tab itu terbuka, termasuk saat kamu pindah ke halaman lain di Praktisin, dan hilang saat tab ditutup atau dimuat ulang. PDF dari dialog unduhan dokumen baru masuk ke daftar bila kamu menekan Gabung dengan PDF Lain. Sandi PDF dipakai sekali untuk membuka file, lalu dibuang; salinan yang sudah terbuka ikut hilang bersama daftarnya. Hasil gabungan tidak bersandi.</li>
        <li>PDF yang kamu pilih di Atur PDF dan PDF ke Gambar diolah di memori browsermu. File, sandi, dan hasilnya tidak dikirim, tidak disimpan di IndexedDB atau penyimpanan lokal, dan hilang saat halamannya ditutup. Penampil PDF beserta fontnya diunduh dari situs ini saat dibutuhkan, dan skrip di dalam PDF tidak dijalankan.</li>
        <li>Daftar nama di Sertifikat Massal, baik yang ditempel maupun dari file, dibaca di browsermu. Isinya tidak dikirim dan tidak disimpan di IndexedDB atau penyimpanan lokal. Daftar itu bertahan di memori selama tab terbuka supaya kamu bisa mengubah sertifikat di editor lalu kembali, dan hilang saat tab ditutup atau dimuat ulang.</li>
        <li>Kompres PDF, Nomor dan Watermark PDF, Kunci PDF, serta Buat dan Buka ZIP bekerja dengan cara yang sama: file, logo, sandi, dan hasilnya hanya ada di memori browsermu, dan hilang saat halamannya ditutup. Sandi yang kamu buat di Kunci PDF tidak disimpan di mana pun, jadi tidak ada yang bisa memulihkannya bila hilang. Sandi lama yang kamu masukkan untuk mengganti atau melepasnya dipakai sekali, lalu dibuang.</li>
      </ul>
      <h2>Kendali di tanganmu</h2>
      <p>Kamu bisa menghapus draf satu per satu di Draf Saya, atau menghapus semua draf kapan saja di bawah ini. “Hapus Semua Draf” menghapus semua draf beserta salinan draf lama. Menghapus data situs di pengaturan browser juga akan menghapusnya, dan browser bisa menghapusnya sendiri bila ruang penyimpanan hampir habis, jadi ekspor draf yang penting.</p>
      <DraftPanel />
      <h2>Perangkat bersama</h2>
      <p>Bila memakai komputer umum atau milik orang lain, hapus draf dan berkas PDF setelah selesai. Orang lain yang memakai browser yang sama dapat membuka draf yang tersimpan.</p>
      <h2>Perubahan kebijakan</h2>
      <p>Bila cara kerja produk berubah, misalnya ketika tersedia penyimpanan online, halaman ini diperbarui sebelum perubahan itu berlaku.</p>
    </InfoPage>
  );
}
