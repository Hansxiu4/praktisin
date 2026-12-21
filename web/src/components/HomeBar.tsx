'use client';
/* Bilah bawah beranda di HP: muncul setelah hero, hilang di dekat kaki halaman. */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { useSiteUi } from './SiteUi';

export function HomeBar() {
  const [hide, setHide] = useState(true);
  const { setSearchOpen } = useSiteUi();
  useEffect(() => {
    const f = () => {
      const h = document.querySelector('.hero')?.getBoundingClientRect();
      const e = document.querySelector('.end-cta')?.getBoundingClientRect();
      setHide(!h || !e || h.bottom > innerHeight * 0.35 || e.top < innerHeight);
    };
    f();
    addEventListener('scroll', f, { passive: true });
    addEventListener('resize', f);
    return () => { removeEventListener('scroll', f); removeEventListener('resize', f); };
  }, []);
  return (
    <div id="hbar" hidden={hide}>
      <button type="button" className="btn out" onClick={() => setSearchOpen(true)}><Icon name="search" /> Cari</button>
      <Link className="btn pri" href="/dokumen/">Buat Dokumen <Icon name="arrow-right" className="go" /></Link>
    </div>
  );
}
