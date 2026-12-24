import type { Metadata } from 'next';
import Link from 'next/link';
import { Footer } from '@/components/Footer';
import { Icon } from '@/components/Icon';
import { SiteNav } from '@/components/SiteNav';

export const metadata: Metadata = { title: 'Halaman tidak ditemukan', robots: { index: false } };

export default function NotFound() {
  return (
    <>
      <a className="skip" href="#utama">Lewati ke konten utama</a>
      <SiteNav />
      <main id="utama" tabIndex={-1} style={{ outline: 0 }}>
        <div className="ph wrap" style={{ paddingBottom: 96 }}>
          <h1>Halaman tidak ditemukan</h1>
          <p className="lead">Alamat yang kamu buka tidak tersedia. Mungkin tautannya salah ketik atau halamannya sudah dipindah.</p>
          <div className="cta" style={{ marginTop: 24, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Link className="btn pri" href="/">Kembali ke Beranda</Link>
            <Link className="btn out" href="/dokumen/">Lihat Semua Dokumen <Icon name="arrow-right" className="go" /></Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
