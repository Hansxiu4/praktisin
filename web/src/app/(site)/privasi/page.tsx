import type { Metadata } from 'next';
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
        <li>Draf hanya tersimpan bila kamu menekan “Simpan draf”. Draf berada di penyimpanan lokal browser ini dan tidak tersedia di perangkat lain.</li>
      </ul>
      <h2>Kendali di tanganmu</h2>
      <p>Kamu bisa menghapus semua draf kapan saja. Menghapus data situs di pengaturan browser juga akan menghapusnya.</p>
      <DraftPanel />
      <h2>Perangkat bersama</h2>
      <p>Bila memakai komputer umum atau milik orang lain, hapus draf dan berkas PDF setelah selesai. Orang lain yang memakai browser yang sama dapat membuka draf yang tersimpan.</p>
      <h2>Perubahan kebijakan</h2>
      <p>Bila cara kerja produk berubah, misalnya ketika tersedia penyimpanan online, halaman ini diperbarui sebelum perubahan itu berlaku.</p>
    </InfoPage>
  );
}
