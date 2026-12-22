import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { AskProvider } from '@/components/AskDialog';
import { DownloadProvider } from '@/components/DownloadProvider';
import { DraftNotices } from '@/components/DraftNotices';
import { LeaveGuard } from '@/components/LeaveGuard';
import { SiteUi } from '@/components/SiteUi';
import { Toaster } from '@/components/Toaster';
import { FONT_KEYS, fontUrl } from '@/lib/engine/fonts';
import { OG_IMAGE, og, SITE_DESC, SITE_NAME, SITE_URL } from '@/lib/site';
import './globals.css';

const jakarta = localFont({ src: './fonts/jakarta.woff2', weight: '200 800', display: 'swap', variable: '--font-jakarta', preload: true });
const inter = localFont({ src: './fonts/inter.woff2', weight: '100 900', display: 'swap', variable: '--font-inter', preload: true });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Praktisin generator dokumen', template: '%s di Praktisin' },
  description: SITE_DESC,
  applicationName: SITE_NAME,
  openGraph: og({ title: 'Praktisin generator dokumen', description: SITE_DESC, url: '/' }),
  twitter: { card: 'summary_large_image', title: 'Praktisin generator dokumen', description: SITE_DESC, images: [OG_IMAGE.url] },
  alternates: { canonical: '/' },
  formatDetection: { telephone: false },
};

/* Font dokumen untuk pratinjau SVG. Berkas yang sama dipakai renderer PDF; dimuat hanya saat dibutuhkan. */
const DOC_FONTS = FONT_KEYS.flatMap((f) => [400, 700].map((w) =>
  `@font-face{font-family:doc-${f};src:url(${fontUrl(f, w)}) format("truetype");font-weight:${w};font-display:block}`)).join('');

export const viewport: Viewport = { themeColor: '#4F46E5', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={`${jakarta.variable} ${inter.variable}`}>
      <head>
        <style>{DOC_FONTS}</style>
      </head>
      <body>
        <Toaster>
          <AskProvider>
            <SiteUi>
              <DownloadProvider>
                <LeaveGuard />
                <DraftNotices />
                {children}
              </DownloadProvider>
            </SiteUi>
          </AskProvider>
        </Toaster>
      </body>
    </html>
  );
}
