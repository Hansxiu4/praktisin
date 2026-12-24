/* Halaman tools: kerangka situs tanpa DocProviders, agar registry, mesin, dan store dokumen tidak ikut dimuat. */
import { Footer } from '@/components/Footer';
import { SiteNav } from '@/components/SiteNav';

export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a className="skip" href="#utama">Lewati ke konten utama</a>
      <SiteNav />
      <main id="utama" tabIndex={-1} style={{ outline: 0 }}>
        {children}
      </main>
      <Footer />
    </>
  );
}
