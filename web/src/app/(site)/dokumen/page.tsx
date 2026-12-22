import type { Metadata } from 'next';
import { DocumentDirectory } from '@/components/DocumentDirectory';
import { og } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Semua generator dokumen',
  description: 'Daftar generator dokumen Praktisin: invoice, kuitansi, surat penawaran, surat jalan, nota, CV, surat lamaran, sertifikat, dan surat resmi.',
  alternates: { canonical: '/dokumen/' },
  openGraph: og({ title: 'Semua generator dokumen di Praktisin', url: '/dokumen/' }),
};

export default function Page() {
  return <DocumentDirectory />;
}
