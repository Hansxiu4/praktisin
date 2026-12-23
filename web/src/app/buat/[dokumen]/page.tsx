import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { DocumentEditor } from '@/components/DocumentEditor';
import { DocumentGuide } from '@/components/DocumentGuide';
import { guideOf } from '@/lib/documents/guides';
import { docCrumbs, DOCS, getDocBySlug } from '@/lib/documents/registry';
import { og, SITE_NAME, SITE_URL } from '@/lib/site';

export const dynamicParams = false;
export const generateStaticParams = () => DOCS.map((D) => ({ dokumen: D.slug }));

export async function generateMetadata({ params }: { params: Promise<{ dokumen: string }> }): Promise<Metadata> {
  const { dokumen } = await params;
  const D = getDocBySlug(dokumen);
  if (!D) return {};
  const { title, desc } = guideOf(D.id);
  return {
    title,
    description: desc,
    alternates: { canonical: `/buat/${D.slug}/` },
    openGraph: og({ title: `${title} di ${SITE_NAME}`, description: desc, url: `/buat/${D.slug}/` }),
  };
}

export default async function Page({ params }: { params: Promise<{ dokumen: string }> }) {
  const { dokumen } = await params;
  const D = getDocBySlug(dokumen);
  if (!D) notFound();
  const url = `/buat/${D.slug}/`;
  /* sama dengan breadcrumb yang terlihat; SITE_URL sudah memuat subpath */
  const crumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: docCrumbs(D).map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE_URL + (href || url) })),
  };
  return (
    <main id="utama" tabIndex={-1} style={{ outline: 0 }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs).replace(/</g, '\\u003c') }} />
      <Suspense>
        <DocumentEditor id={D.id} />
      </Suspense>
      <DocumentGuide doc={D} />
    </main>
  );
}
