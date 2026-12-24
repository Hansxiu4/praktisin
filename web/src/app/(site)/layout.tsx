import { DocProviders } from '@/components/DocProviders';
import { Footer } from '@/components/Footer';
import { SiteNav } from '@/components/SiteNav';
import { TemplateProvider } from '@/components/TemplateProvider';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <DocProviders>
      <TemplateProvider>
        <a className="skip" href="#utama">Lewati ke konten utama</a>
        <SiteNav />
        <main id="utama" tabIndex={-1} style={{ outline: 0 }}>
          {children}
        </main>
        <Footer />
      </TemplateProvider>
    </DocProviders>
  );
}
