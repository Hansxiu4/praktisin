'use client';
/* Peta id tool ke komponennya. Terpisah dari lib/tools/registry.ts agar pencarian dan navigasi tidak memuat kode tool,
   dan memakai dynamic() agar tiap halaman hanya memuat tool-nya sendiri. Tanpa ssr: false: formulir awal tetap dirender
   ke HTML. */
import dynamic from 'next/dynamic';

const VIEWS: Record<string, React.ComponentType> = {
  terbilang: dynamic(() => import('./TerbilangTool').then((m) => m.TerbilangTool)),
  whatsapp: dynamic(() => import('./WhatsappTool').then((m) => m.WhatsappTool)),
  qr: dynamic(() => import('./QrTool').then((m) => m.QrTool)),
  pngjpg: dynamic(() => import('./KonversiTool').then((m) => m.PngKeJpg)),
  jpgpng: dynamic(() => import('./KonversiTool').then((m) => m.JpgKePng)),
  heicjpg: dynamic(() => import('./HeicTool').then((m) => m.HeicTool)),
  dngjpg: dynamic(() => import('./DngTool').then((m) => m.DngTool)),
  kompres: dynamic(() => import('./KompresTool').then((m) => m.KompresTool)),
  ubahukuran: dynamic(() => import('./UbahUkuranTool').then((m) => m.UbahUkuranTool)),
  pasfoto: dynamic(() => import('./PasFotoTool').then((m) => m.PasFotoTool)),
  gambarpdf: dynamic(() => import('./GambarPdfTool').then((m) => m.GambarPdfTool)),
  kompresvideo: dynamic(() => import('./KompresVideoTool').then((m) => m.KompresVideoTool)),
  potongvideo: dynamic(() => import('./PotongVideoTool').then((m) => m.PotongVideoTool)),
  ambilaudio: dynamic(() => import('./AmbilAudioTool').then((m) => m.AmbilAudioTool)),
  aturpdf: dynamic(() => import('./AturPdfTool').then((m) => m.AturPdfTool)),
  pdfgambar: dynamic(() => import('./PdfGambarTool').then((m) => m.PdfGambarTool)),
  nomorpdf: dynamic(() => import('./NomorTool').then((m) => m.NomorTool)),
  kuncipdf: dynamic(() => import('./KunciTool').then((m) => m.KunciTool)),
  kecilpdf: dynamic(() => import('./KompresPdfTool').then((m) => m.KompresPdfTool)),
  sertifikatmassal: dynamic(() => import('./SertifikatMassalTool').then((m) => m.SertifikatMassalTool)),
  zip: dynamic(() => import('./ZipTool').then((m) => m.ZipTool)),
  gabungpdf: dynamic(() => import('./GabungTool').then((m) => m.GabungTool)),
};

export function ToolView({ id }: { id: string }) {
  const V = VIEWS[id];
  return V ? <V /> : null;
}
