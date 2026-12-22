import type { Metadata } from 'next';
import Link from 'next/link';
import { InfoPage } from '@/components/InfoPage';
import { og } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Kebijakan Cookie',
  description: 'Praktisin tidak memasang cookie iklan atau pelacak. Penyimpanan lokal hanya dipakai untuk draf yang kamu simpan sendiri.',
  alternates: { canonical: '/cookie/' },
  openGraph: og({ title: 'Kebijakan Cookie di Praktisin', url: '/cookie/' }),
};

export default function Page() {
  return (
    <InfoPage title="Kebijakan Cookie">
      <p className="lead">Praktisin tidak memasang cookie iklan atau pelacak.</p>
      <h2>Penyimpanan lokal</h2>
      <p>Situs ini memakai penyimpanan lokal browser hanya untuk draf yang kamu simpan sendiri. Bentuknya mirip cookie, tetapi isinya tidak ikut terkirim saat kamu membuka halaman.</p>
      <h2>Mengelola penyimpanan</h2>
      <p>Hapus draf melalui halaman <Link className="lnk" style={{ display: 'inline', textDecoration: 'underline' }} href="/privasi/">Kebijakan Privasi</Link>, atau melalui menu data situs di browsermu.</p>
    </InfoPage>
  );
}
