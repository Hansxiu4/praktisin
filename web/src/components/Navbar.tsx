'use client';
/* Navigasi utama: menu besar "Buat Dokumen", pencarian dalam dialog, dan menu lembar bawah di HP. */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { Entry } from '@/lib/search';
import { BrandLogo } from './BrandLogo';
import { DocIcon } from './DocIcon';
import { DocumentSearch } from './DocumentSearch';
import { Icon } from './Icon';
import { Dialog, DialogClose, DialogContent, DialogTitle } from './ui/dialog';
import { useSiteUi } from './SiteUi';

const MEGA: [string, string[]][] = [
  ['Dokumen Bisnis', ['invoice', 'penawaran', 'suratjalan', 'nota']],
  ['Dokumen Pekerjaan', ['cv', 'lamaran']],
  ['Pendidikan dan Administrasi', ['kuitansi', 'sertifikat', 'resmi']],
];

/** Tautan di menu HP. */
export const menuLinks = (tools: boolean): [string, string][] => [
  ['/', 'Beranda'], ['/dokumen/', 'Semua Dokumen'], ['/template/', 'Template'], ...(tools ? [['/tools/', 'Tools'] as [string, string]] : []),
  ['/#cara-kerja', 'Cara Kerja'], ['/#faq', 'FAQ'], ['/draf/', 'Draf Saya'],
];

/** entries dan tools dari SiteNav; tools: tautan ke /tools/ sudah boleh tampil. */
export function Navbar({ entries, tools }: { entries: Entry[]; tools: boolean }) {
  const docs = entries.filter((e) => e.kind === 'doc');
  const path = usePathname();
  const [mega, setMega] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { searchOpen, setSearchOpen, menuOpen, setMenuOpen } = useSiteUi();
  const hdr = useRef<HTMLElement>(null);
  const megaBtn = useRef<HTMLButtonElement>(null);
  const cur = path === '/' ? 'beranda' : path.startsWith('/dokumen') ? 'dokumen' : path.startsWith('/template') ? 'template' : path.startsWith('/tools') ? 'tools' : path.startsWith('/draf') ? 'draf' : '';

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  useEffect(() => {
    if (!mega) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setMega(false); megaBtn.current?.focus(); }
    };
    const click = (e: MouseEvent) => {
      if (!hdr.current?.contains(e.target as Node)) setMega(false);
    };
    document.addEventListener('keydown', key);
    document.addEventListener('click', click);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('click', click); };
  }, [mega]);

  /* tutup menu saat berpindah halaman */
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setMega(false);
  }

  const close = () => setMega(false);
  return (
    <>
      <header className={`nav ${scrolled ? 'scrolled' : ''}`} id="nav" ref={hdr}>
        <div className="wrap">
          <Link className="logo" href="/" aria-label="Praktisin, ke beranda" onClick={close}>
            <BrandLogo />
          </Link>
          <nav aria-label="Navigasi utama">
            <ul>
              <li><Link href="/" aria-current={cur === 'beranda' ? 'page' : undefined}>Beranda</Link></li>
              <li>
                <button type="button" id="megab" ref={megaBtn} aria-expanded={mega} aria-controls="mega" aria-current={cur === 'dokumen' ? 'page' : undefined} onClick={() => setMega((v) => !v)}>
                  Buat Dokumen <Icon name="chevron-down" />
                </button>
              </li>
              <li><Link href="/template/" aria-current={cur === 'template' ? 'page' : undefined}>Template</Link></li>
              {tools ? <li><Link href="/tools/" aria-current={cur === 'tools' ? 'page' : undefined}>Tools</Link></li> : null}
              <li><Link href="/#cara-kerja">Cara Kerja</Link></li>
              <li><Link href="/#faq">FAQ</Link></li>
              <li><Link href="/draf/" aria-current={cur === 'draf' ? 'page' : undefined}>Draf Saya</Link></li>
            </ul>
          </nav>
          <div className="end">
            <button type="button" className="ib" aria-label="Cari dokumen" onClick={() => setSearchOpen(true)}><Icon name="search" /></button>
            <Link className="btn pri" href="/dokumen/">Buat Dokumen <Icon name="arrow-right" className="go" /></Link>
            <button type="button" className="ib burger" aria-label="Buka menu" onClick={() => setMenuOpen(true)}><Icon name="menu" /></button>
          </div>
        </div>
        <div className="mega wrap" id="mega" hidden={!mega}>
          <div className="cols">
            {MEGA.map(([t, L]) => (
              <div key={t}>
                <h3>{t}</h3>
                {L.map((id) => docs.find((D) => D.id === id)).filter((D) => !!D).map((D) => (
                  <Link key={D.id} className="mrow" href={D.href} onClick={close}>
                    <DocIcon doc={D} size="s" />
                    <span><b>{D.name}</b><small>{D.desc}</small></span>
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
      </header>

      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent id="dsearch" onClick={(e) => { if (e.target === e.currentTarget) setSearchOpen(false); }}>
          <DialogTitle className="sr">Cari dokumen</DialogTitle>
          <DocumentSearch id="q-dlg" entries={entries} inDialog onPick={() => setSearchOpen(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent id="dnav">
          <DialogTitle className="sr">Menu</DialogTitle>
          <div className="hd">
            <span className="logo"><BrandLogo /></span>
            <DialogClose className="ib" aria-label="Tutup menu"><Icon name="x" /></DialogClose>
          </div>
          <nav aria-label="Navigasi seluler">
            <div className="gr">
              {docs.map((D) => (
                <Link key={D.id} className="mrow" href={D.href} onClick={() => setMenuOpen(false)}>
                  <DocIcon doc={D} size="s" />
                  <b>{D.short}</b>
                </Link>
              ))}
            </div>
            <div className="ln">
              {menuLinks(tools).map(([h, l]) => (
                <Link key={h} href={h} onClick={() => setMenuOpen(false)}>{l}</Link>
              ))}
            </div>
          </nav>
        </DialogContent>
      </Dialog>
    </>
  );
}
