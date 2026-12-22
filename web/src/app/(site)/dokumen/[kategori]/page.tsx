import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DocumentDirectory } from '@/components/DocumentDirectory';
import { CATS } from '@/lib/documents/shared';
import { DOCS } from '@/lib/documents/registry';
import { og } from '@/lib/site';

export const dynamicParams = false;
export const generateStaticParams = () => CATS.map(([k]) => ({ kategori: k }));

export async function generateMetadata({ params }: { params: Promise<{ kategori: string }> }): Promise<Metadata> {
  const { kategori } = await params;
  const c = CATS.find((x) => x[0] === kategori);
  if (!c) return {};
  const names = DOCS.filter((D) => D.cat.includes(c[0])).map((D) => D.short.toLowerCase());
  return {
    title: c[1],
    description: `Generator ${c[1].toLowerCase()} di Praktisin: ${names.join(', ')}. Isi formulir, lihat pratinjau, lalu unduh PDF.`,
    alternates: { canonical: `/dokumen/${c[0]}/` },
    openGraph: og({ title: `${c[1]} di Praktisin`, url: `/dokumen/${c[0]}/` }),
  };
}

export default async function Page({ params }: { params: Promise<{ kategori: string }> }) {
  const { kategori } = await params;
  if (!CATS.some((c) => c[0] === kategori)) notFound();
  return <DocumentDirectory initialCat={kategori} />;
}
