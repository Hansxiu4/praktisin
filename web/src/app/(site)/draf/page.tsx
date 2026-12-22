import type { Metadata } from 'next';
import { Crumb } from '@/components/Crumb';
import { DraftList } from '@/components/DraftList';
import { Icon } from '@/components/Icon';
import { og } from '@/lib/site';

/* Isi halaman ini berbeda per browser, jadi tidak diindeks dan tidak masuk sitemap. */
export const metadata: Metadata = {
  title: 'Draf Saya',
  description: 'Semua draf dokumen yang tersimpan di browser ini.',
  robots: { index: false, follow: false },
  alternates: { canonical: '/draf/' },
  openGraph: og({ title: 'Draf Saya di Praktisin', url: '/draf/' }),
};

export default function Page() {
  return (
    <div id="v-draf">
      <div className="ph wrap">
        <Crumb items={[['Beranda', '/'], ['Draf Saya']]} />
        <h1>Draf Saya</h1>
        <p className="lead dl-note"><Icon name="info" /> <span>Draf hanya ada di browser ini dan bisa terhapus oleh browser atau saat data situs dibersihkan. Ekspor draf yang penting.</span></p>
      </div>
      <div className="wrap">
        <DraftList />
      </div>
    </div>
  );
}
