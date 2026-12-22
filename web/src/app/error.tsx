'use client';
/* Pengaman terakhir bila halaman gagal dirender (misalnya data tersimpan yang rusak lolos pemeriksaan).
   Konvensi Next.js 16: komponen klien dengan prop error dan retry (node_modules/next/dist/docs/.../error.md). */
import Link from 'next/link';
import { useEffect } from 'react';
import { Icon } from '@/components/Icon';

export default function ErrorPage({ error }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main id="utama" tabIndex={-1} style={{ outline: 0 }}>
      <div className="ph wrap" style={{ paddingBottom: 96 }}>
        <h1>Halaman ini gagal dimuat</h1>
        <p className="lead">Terjadi kesalahan saat menampilkan halaman. Isian yang belum disimpan mungkin hilang, tetapi draf yang sudah tersimpan tidak dihapus. Bila masalahnya berasal dari draf yang rusak, buka Draf Saya untuk mengunduh data mentahnya atau menghapusnya.</p>
        <div className="cta" style={{ marginTop: 24, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <button type="button" className="btn pri" onClick={() => location.reload()}><Icon name="rotate-ccw" /> Muat Ulang</button>
          <Link className="btn out" href="/draf/">Buka Draf Saya <Icon name="arrow-right" className="go" /></Link>
          <Link className="btn out" href="/">Kembali ke Beranda</Link>
        </div>
      </div>
    </main>
  );
}
