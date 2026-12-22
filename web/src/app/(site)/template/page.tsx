import type { Metadata } from 'next';
import { TemplateGallery } from '@/components/TemplateGallery';
import { og } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Template dokumen',
  description: '28 template dokumen gratis untuk invoice, kuitansi, surat penawaran, surat jalan, nota, CV, surat lamaran, sertifikat, dan surat resmi.',
  alternates: { canonical: '/template/' },
  openGraph: og({ title: 'Template dokumen di Praktisin', url: '/template/' }),
};

export default function Page() {
  return <TemplateGallery />;
}
