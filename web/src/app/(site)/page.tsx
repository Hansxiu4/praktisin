import type { Metadata } from 'next';
import Link from 'next/link';
import { CustomizeStage } from '@/components/CustomizeStage';
import { DocSheet } from '@/components/DocSheet';
import { DocumentCard } from '@/components/DocumentCard';
import { FAQAccordion } from '@/components/FAQAccordion';
import { FindSection } from '@/components/FindSection';
import { HeroSection } from '@/components/HeroSection';
import { HomeBar } from '@/components/HomeBar';
import { Icon } from '@/components/Icon';
import { TemplateCard } from '@/components/TemplateCard';
import { ToolsSection } from '@/components/tools/ToolsSection';
import { C } from '@/lib/documents/shared';
import { DOCS, docHref } from '@/lib/documents/registry';
import { ENTRIES } from '@/lib/search-index';
import { FAQ, SITE_DESC, SITE_NAME, SITE_URL, faqPlain } from '@/lib/site';

export const metadata: Metadata = {
  title: { absolute: 'Praktisin generator dokumen' },
  description: SITE_DESC,
  alternates: { canonical: '/' },
};

const SHOW4: [string, string][] = [['invoice', 'minimal'], ['invoice', 'corporate'], ['kuitansi', 'classic'], ['penawaran', 'modern']];
const AUD: [string, string, string, string, string, [string, string]][] = [
  ['a', 'UMKM', 'Buat invoice, nota, dan kuitansi untuk transaksi usaha.', 'nota', 'Buat Nota Penjualan', ['nota', 'modern']],
  ['b', 'Freelancer', 'Kirim penawaran dan tagihan profesional kepada klien.', 'penawaran', 'Buat Surat Penawaran', ['invoice', 'modern']],
  ['c', 'Mahasiswa dan Pencari Kerja', 'Siapkan CV dan surat lamaran dengan lebih mudah.', 'cv', 'Buat CV', ['cv', 'elegant']],
  ['d', 'Perusahaan dan Organisasi', 'Permudah pembuatan berbagai dokumen administrasi.', 'resmi', 'Buat Surat Resmi', ['resmi', 'formal']],
];
const BEN: [Parameters<typeof Icon>[0]['name'], string, string][] = [
  ['monitor-smartphone', 'Tanpa Instalasi', 'Gunakan langsung melalui browser di laptop maupun smartphone.'],
  ['layout-template', 'Template Profesional', 'Gunakan format dokumen yang rapi dan mudah disesuaikan.'],
  ['calculator', 'Perhitungan Otomatis', 'Subtotal, diskon, dan total transaksi dihitung secara otomatis.'],
  ['eye', 'Pratinjau Langsung', 'Lihat perubahan dokumen setiap kali kamu mengisi data.'],
  ['palette', 'Mudah Disesuaikan', 'Tambahkan logo, ubah warna, dan sesuaikan informasi perusahaan.'],
  ['shield-check', 'Privasi Dokumen', 'Dokumen disusun di browsermu. Isi formulir tidak dikirim ke server Praktisin.'],
];

const jsonLd = [
  { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: faqPlain(a) } })) },
  { '@context': 'https://schema.org', '@type': 'WebApplication', name: SITE_NAME, url: SITE_URL + '/', applicationCategory: 'BusinessApplication', operatingSystem: 'Web', inLanguage: 'id-ID', description: SITE_DESC, offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' } },
];

export default function HomePage() {
  return (
    <div id="v-home">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <section className="hero" aria-labelledby="h-hero">
        <div className="field" aria-hidden="true" />
        <div className="wrap in">
          <div>
            <p className="tag"><Icon name="file-text" /> Generator Dokumen Online</p>
            <h1 id="h-hero"><span>Buat Dokumen</span> <span>Profesional dalam</span> <span><em>Hitungan Menit.</em></span></h1>
            <p className="lead">Buat invoice, kuitansi, surat penawaran, CV, dan berbagai dokumen lainnya dengan mudah. Pilih template, isi data, lalu unduh dokumen dalam format PDF.</p>
            <div className="cta">
              <Link className="btn pri lg" href="/buat/invoice/">Buat Dokumen Gratis <Icon name="arrow-right" className="go" /></Link>
              <Link className="btn out lg" href="/template/">Lihat Template</Link>
            </div>
            <ul className="ticks">
              <li><Icon name="check" /> Tanpa perlu daftar</li>
              <li><Icon name="check" /> Gratis digunakan</li>
              <li><Icon name="check" /> Langsung unduh PDF</li>
            </ul>
          </div>
          <div className="demo" id="demo" role="group" aria-label="Contoh generator invoice yang bisa dicoba">
            <HeroSection />
          </div>
        </div>
      </section>

      <FindSection entries={ENTRIES} />

      <section className="sec wrap" aria-labelledby="h-pop">
        <div className="sec-h">
          <p className="tag">Generator Dokumen</p>
          <h2 id="h-pop">Mulai dari dokumen yang kamu butuhkan.</h2>
          <p className="lead">Temukan berbagai jenis dokumen untuk kebutuhan bisnis, pekerjaan, pendidikan, dan administrasi sehari-hari.</p>
        </div>
        <div className="grid3" id="pop">
          {DOCS.map((D) => <DocumentCard key={D.id} doc={D} big={!!D.top} />)}
        </div>
        <div className="mid"><Link className="btn out" href="/dokumen/">Lihat Semua Dokumen</Link></div>
      </section>

      <ToolsSection />

      <section className="sec wrap" id="cara-kerja" style={{ background: 'var(--bg2)' }} aria-labelledby="h-how">
        <div className="sec-h">
          <h2 id="h-how">Buat dokumen dalam 3 langkah mudah.</h2>
          <p className="lead">Tanpa proses yang rumit. Selesaikan dokumenmu langsung dari browser.</p>
        </div>
        <ol className="steps" id="steps">
          <li>
            <div className="pic" id="st1" aria-hidden="true" style={{ background: 'var(--soft)' }}>
              {[['penawaran', 'formal'], ['cv', 'modern'], ['invoice', 'corporate']].map(([a, b]) => <div className="t3" key={a}><DocSheet id={a} tpl={b} /></div>)}
              <span className="chk" style={{ right: '22%', top: 20 }}><Icon name="check" className="s" /></span>
            </div>
            <p className="no"><span>1</span></p>
            <h3>Pilih Dokumen</h3>
            <p>Pilih jenis dokumen dan template yang sesuai dengan kebutuhanmu.</p>
          </li>
          <li>
            <div className="pic" aria-hidden="true">
              <div className="ff">
                <div>Nama pelanggan<i className="on">PT Maju Bersama <Icon name="check" className="s" /></i></div>
                <div>Harga satuan<i>Rp1.500.000</i></div>
                <p className="t"><span>Total</span><span>Rp1.500.000</span></p>
              </div>
            </div>
            <p className="no"><span>2</span></p>
            <h3>Isi Informasi</h3>
            <p>Masukkan data yang diperlukan dan lihat hasilnya secara langsung.</p>
          </li>
          <li>
            <div className="pic" id="st3" aria-hidden="true" style={{ background: '#E0E7FF' }}>
              <div className="fin"><DocSheet id="invoice" tpl="minimal" /></div>
              <div className="file"><Icon name="file-check" /><span>Invoice INV-0012.pdf<small>Siap diunduh</small></span></div>
            </div>
            <p className="no"><span>3</span></p>
            <h3>Unduh PDF</h3>
            <p>Periksa kembali dokumenmu, lalu unduh dalam format PDF siap digunakan.</p>
          </li>
        </ol>
      </section>

      <section className="sec wrap" aria-labelledby="h-tpl">
        <div className="sec-h row">
          <div>
            <h2 id="h-tpl">Template profesional untuk setiap kebutuhan.</h2>
            <p className="lead">Pilih tampilan yang sesuai dengan identitas dan kebutuhan dokumenmu.</p>
          </div>
          <Link className="btn out" href="/template/">Jelajahi Semua Template</Link>
        </div>
        <div className="tgrid" id="show4">
          {SHOW4.map(([a, b]) => <TemplateCard key={a + b} docId={a} tplId={b} />)}
        </div>
      </section>

      <section className="sec wrap" style={{ background: 'var(--soft)' }} aria-labelledby="h-ben">
        <div className="ben">
          <CustomizeStage />
          <div>
            <h2 id="h-ben">Lebih mudah, lebih cepat, lebih praktis.</h2>
            <ul className="bl">
              {BEN.map(([i, t, p]) => <li key={t}><Icon name={i} /><h3>{t}</h3><p>{p}</p></li>)}
            </ul>
          </div>
        </div>
      </section>

      <section className="sec wrap" aria-labelledby="h-aud">
        <div className="sec-h"><h2 id="h-aud">Dirancang untuk berbagai kebutuhan.</h2></div>
        <div className="aud" id="aud">
          {AUD.map(([k, t, p, id, l, s]) => (
            <Link key={k} className={`au ${k} ${k === 'a' || k === 'd' ? 'dark' : ''}`} href={docHref(id)}>
              <h3>{t}</h3>
              <p>{p}</p>
              <span className="lnk">{l} <Icon name="arrow-right" className="go" /></span>
              <div className="pk" aria-hidden="true"><DocSheet id={s[0]} tpl={s[1]} /></div>
            </Link>
          ))}
        </div>
      </section>

      <section className="sec wrap" id="faq" style={{ background: 'var(--bg2)' }} aria-labelledby="h-faq">
        <div className="faq">
          <div>
            <h2 id="h-faq">Pertanyaan yang sering diajukan.</h2>
            <div className="trust">
              <h3>Isi dokumenmu tetap di perangkatmu</h3>
              <p>Pratinjau dan PDF dibuat di dalam browser. Draf hanya tersimpan saat kamu memintanya, dan bisa kamu hapus kapan saja.</p>
              <Link className="lnk" href="/privasi/">Baca Kebijakan Privasi <Icon name="arrow-right" className="go" /></Link>
            </div>
          </div>
          <FAQAccordion />
        </div>
      </section>

      <section className="end-cta dark" aria-labelledby="h-end">
        <div className="wrap in">
          <div style={{ paddingBlock: 'clamp(48px,6vw,88px)' }}>
            <h2 id="h-end">Siap membuat dokumen pertamamu?</h2>
            <p>Mulai sekarang dan buat dokumen profesional dalam beberapa langkah sederhana.</p>
            <div className="cta">
              <Link className="btn wht lg" href="/buat/invoice/">Buat Dokumen Gratis <Icon name="arrow-right" className="go" /></Link>
              <span>Tanpa daftar. Tanpa instalasi.</span>
            </div>
          </div>
          <div className="crop" id="crop" aria-hidden="true"><DocSheet id="invoice" tpl="modern" accent={C.indigo} /></div>
        </div>
      </section>
      <HomeBar />
    </div>
  );
}
