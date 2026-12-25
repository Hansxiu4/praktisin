/* Kaki halaman. Tautan "Hubungi Kami" hanya tampil bila NEXT_PUBLIC_CONTACT_EMAIL diisi. */
import Link from 'next/link';
import { CONTACT_EMAIL } from '@/lib/site';
import { toolHref, TOOLS, toolsPublic, type ToolDef } from '@/lib/tools/registry';
import { BrandLogo } from './BrandLogo';

export function Footer({ tools = TOOLS }: { tools?: ToolDef[] }) {
  return (
    <footer className="foot dark" id="foot">
      <div className="wrap">
        <div className="top">
          <div>
            <Link className="logo" href="/"><BrandLogo white /></Link>
            <p>Platform pembuatan dokumen online untuk membantu pekerjaan dan kebutuhan administrasimu menjadi lebih praktis.</p>
            <p className="tl">Buat Dokumen, Jadi Lebih Praktis.</p>
          </div>
          <div>
            <h2>Produk</h2>
            <ul>
              <li><Link href="/dokumen/">Semua Dokumen</Link></li>
              <li><Link href="/template/">Template</Link></li>
              <li><Link href="/buat/invoice/">Invoice Generator</Link></li>
              <li><Link href="/buat/kuitansi/">Kuitansi</Link></li>
              <li><Link href="/buat/surat-penawaran/">Surat Penawaran</Link></li>
              {tools.slice(0, 4).map((t) => <li key={t.id}><Link href={toolHref(t)}>{t.short}</Link></li>)}
              {toolsPublic(tools) ? <li><Link href="/tools/">Semua Tools</Link></li> : null}
            </ul>
          </div>
          <div>
            <h2>Kategori</h2>
            <ul>
              <li><Link href="/dokumen/bisnis/">Dokumen Bisnis</Link></li>
              <li><Link href="/dokumen/pekerjaan/">Dokumen Pekerjaan</Link></li>
              <li><Link href="/dokumen/pendidikan/">Dokumen Pendidikan</Link></li>
              <li><Link href="/dokumen/administrasi/">Dokumen Administrasi</Link></li>
            </ul>
          </div>
          <div>
            <h2>Informasi</h2>
            <ul>
              <li><Link href="/tentang/">Tentang Praktisin</Link></li>
              <li><Link href="/#cara-kerja">Cara Kerja</Link></li>
              <li><Link href="/#faq">FAQ</Link></li>
              {CONTACT_EMAIL ? <li><a href={`mailto:${CONTACT_EMAIL}`}>Hubungi Kami</a></li> : null}
            </ul>
          </div>
          <div>
            <h2>Legal</h2>
            <ul>
              <li><Link href="/privasi/">Kebijakan Privasi</Link></li>
              <li><Link href="/syarat/">Syarat dan Ketentuan</Link></li>
              <li><Link href="/cookie/">Kebijakan Cookie</Link></li>
            </ul>
          </div>
        </div>
        <p className="bot">© 2026 Praktisin. Hak cipta dilindungi.</p>
      </div>
    </footer>
  );
}
