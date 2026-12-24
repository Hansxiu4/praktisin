import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Crumb } from '@/components/Crumb';
import { Icon } from '@/components/Icon';
import { ToolGuide } from '@/components/tools/ToolGuide';
import { ToolView } from '@/components/tools/ToolView';
import { og, SITE_NAME, SITE_URL } from '@/lib/site';
import { toolGuideOf } from '@/lib/tools/guides';
import { getToolBySlug, toolCrumbs, toolHref, TOOLS } from '@/lib/tools/registry';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => TOOLS.map((t) => ({ slug: t.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const T = getToolBySlug((await params).slug);
  if (!T) return {};
  const { title, desc } = toolGuideOf(T.id);
  return {
    title,
    description: desc,
    alternates: { canonical: toolHref(T) },
    openGraph: og({ title: `${title} di ${SITE_NAME}`, description: desc, url: toolHref(T) }),
  };
}

export default async function Page({ params }: Props) {
  const T = getToolBySlug((await params).slug);
  if (!T) notFound();
  const url = toolHref(T), g = toolGuideOf(T.id), crumbs = toolCrumbs(T);
  /* breadcrumb sama dengan yang terlihat; tanpa rating atau ulasan karena memang tidak ada */
  const jsonLd = [
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE_URL + (href || url) })) },
    { '@context': 'https://schema.org', '@type': 'WebApplication', name: T.name, url: SITE_URL + url, description: g.desc, applicationCategory: 'BusinessApplication', operatingSystem: 'Web', inLanguage: 'id-ID', offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' } },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <section className={`tp c-${T.col}`} aria-labelledby="h-tool">
        <div className="wrap in">
          <div className="tp-h dark">
            <Crumb items={crumbs} />
            <h1 id="h-tool">{T.name}</h1>
            <p className="lead">{g.lead}</p>
          </div>
          <div className="tp-c">
            <noscript><p className="nojs">Tool ini membutuhkan JavaScript. Aktifkan JavaScript di pengaturan browser, lalu muat ulang halaman. Panduan di bawah tetap bisa dibaca.</p></noscript>
            <ToolView id={T.id} />
            <p className="tp-p"><Icon name="shield-check" /> {g.privasi ?? 'Diolah di browsermu. Isianmu tidak dikirim dan tidak disimpan.'}</p>
          </div>
        </div>
      </section>
      <ToolGuide tool={T} />
    </>
  );
}
