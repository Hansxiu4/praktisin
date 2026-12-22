import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { DocumentEditor } from '@/components/DocumentEditor';
import { DOCS, getDocBySlug } from '@/lib/documents/registry';
import { og } from '@/lib/site';

export const dynamicParams = false;
export const generateStaticParams = () => DOCS.map((D) => ({ dokumen: D.slug }));

export async function generateMetadata({ params }: { params: Promise<{ dokumen: string }> }): Promise<Metadata> {
  const { dokumen } = await params;
  const D = getDocBySlug(dokumen);
  if (!D) return {};
  return {
    title: `Buat ${D.short}`,
    description: `${D.desc} ${D.lead} Gratis, tanpa daftar, langsung unduh PDF.`,
    alternates: { canonical: `/buat/${D.slug}/` },
    openGraph: og({ title: `Buat ${D.short} di Praktisin`, description: D.desc, url: `/buat/${D.slug}/` }),
  };
}

export default async function Page({ params }: { params: Promise<{ dokumen: string }> }) {
  const { dokumen } = await params;
  const D = getDocBySlug(dokumen);
  if (!D) notFound();
  return (
    <main id="utama" tabIndex={-1} style={{ outline: 0 }}>
      <Suspense>
        <DocumentEditor id={D.id} />
      </Suspense>
    </main>
  );
}
