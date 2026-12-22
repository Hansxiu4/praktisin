import type { Metadata } from 'next';
import Link from 'next/link';
import { InfoPage } from '@/components/InfoPage';
import { og } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Kebijakan Cookie',
  description: 'Praktisin tidak memasang cookie iklan atau pelacak. Penyimpanan browser hanya dipakai untuk draf yang kamu simpan sendiri dan pilihan format unduhan.',
  alternates: { canonical: '/cookie/' },
  openGraph: og({ title: 'Kebijakan Cookie di Praktisin', url: '/cookie/' }),
};

export default function Page() {
  return (
    <InfoPage title="Kebijakan Cookie">
      <p className="lead">Praktisin tidak memasang cookie iklan atau pelacak.</p>
      <h2>Penyimpanan browser</h2>
      <p>Situs ini memakai penyimpanan browser, bukan cookie. Isinya tidak ikut terkirim saat kamu membuka halaman dan tidak dikirim ke server Praktisin:</p>
      <ul>
        <li>IndexedDB: draf yang kamu simpan sendiri, bisa lebih dari satu per jenis dokumen.</li>
        <li>Penyimpanan lokal: salinan draf dari versi sebelumnya (<code>praktisin.draf.*</code>, sebagai cadangan), penanda bahwa draf lama sudah disalin (<code>praktisin.migrasi</code>), draf yang terakhir dibuka per jenis dokumen (<code>praktisin.aktif.*</code>), dan format unduhan terakhir per jenis dokumen (<code>praktisin.format.*</code>).</li>
        <li>Penyimpanan sesi (hilang saat tab ditutup): penanda bahwa pesan “draf lama belum bisa dipindahkan” sudah ditampilkan di tab ini (<code>praktisin.migrasi.diberitahu</code>).</li>
      </ul>
      <h2>Mengelola penyimpanan</h2>
      <p>Kelola draf di halaman <Link className="lnk" style={{ display: 'inline', textDecoration: 'underline' }} href="/draf/">Draf Saya</Link>, hapus semuanya melalui halaman <Link className="lnk" style={{ display: 'inline', textDecoration: 'underline' }} href="/privasi/">Kebijakan Privasi</Link>, atau hapus data situs melalui pengaturan browsermu.</p>
    </InfoPage>
  );
}
