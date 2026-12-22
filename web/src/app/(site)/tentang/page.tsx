import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { InfoPage } from '@/components/InfoPage';
import { og } from '@/lib/site';

export const metadata: Metadata = {
  title: { absolute: 'Tentang Praktisin' },
  description: 'Praktisin membantu kamu membuat dokumen yang rapi tanpa keahlian desain dan tanpa memasang aplikasi.',
  alternates: { canonical: '/tentang/' },
  openGraph: og({ title: 'Tentang Praktisin', url: '/tentang/' }),
};

export default function Page() {
  return (
    <InfoPage title="Tentang Praktisin">
      <p className="lead">Praktisin membantu kamu membuat dokumen yang rapi tanpa keahlian desain dan tanpa memasang aplikasi.</p>
      <p>Banyak urusan usaha, pekerjaan, dan organisasi bergantung pada dokumen sederhana: tagihan, bukti pembayaran, penawaran, surat. Formatnya selalu sama, tetapi menyusunnya dari nol tetap memakan waktu. Praktisin menyediakan formulir yang jelas untuk tiap dokumen, lalu menyusun tata letaknya untukmu.</p>
      <h2>Cara kami merancang</h2>
      <ul>
        <li>Format mengikuti kebiasaan di Indonesia: Rupiah, terbilang, tanggal, dan susunan surat.</li>
        <li>Pratinjau dan PDF dibuat dari tata letak yang sama, sehingga yang kamu lihat adalah yang kamu unduh.</li>
        <li>Tidak ada akun yang harus dibuat untuk mengunduh dokumen.</li>
      </ul>
      <p><Link className="btn pri" href="/dokumen/">Lihat Semua Dokumen <Icon name="arrow-right" className="go" /></Link></p>
    </InfoPage>
  );
}
