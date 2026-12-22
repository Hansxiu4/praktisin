/* Gambar pratinjau tautan (Open Graph/Twitter), diekspor sebagai berkas statis /og.png.
   Berupa Route Handler, bukan konvensi opengraph-image, agar berkasnya berekstensi .png di hosting statis. */
import { ImageResponse } from 'next/og';
import { OG_IMAGE } from '@/lib/site';

export const dynamic = 'force-static';

export function GET() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 80, background: '#4F46E5', color: '#fff' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, fontSize: 44, fontWeight: 800 }}>
          <svg width="72" height="72" viewBox="0 0 32 32"><path fill="#fff" fillRule="evenodd" d="M7 2h12l9 9v3.500a8 8 0 0 1-8 8h-6V28a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm7 11v3.500h4a1.75 1.75 0 0 0 0-3.500Z" /><path fill="#818CF8" d="M19 2l9 9h-7a2 2 0 0 1-2-2Z" /></svg>
          Praktisin
        </div>
        <div style={{ fontSize: 72, fontWeight: 800, marginTop: 40, lineHeight: 1.1 }}>Buat Dokumen Profesional dalam Hitungan Menit.</div>
        <div style={{ fontSize: 32, marginTop: 28, color: '#E0E7FF' }}>Invoice, kuitansi, surat, CV. Isi formulir, unduh PDF.</div>
      </div>
    ),
    { width: OG_IMAGE.width, height: OG_IMAGE.height },
  );
}
