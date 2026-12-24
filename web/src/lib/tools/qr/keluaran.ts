/* Mengubah SVG QR menjadi PNG dan PDF A4 di browser, serta membaca logo unggahan. */
import { gambarQr, type Logo, type Rancangan } from './gambar';
import { masalahLogo } from './logo';

export const UKURAN = [512, 1024, 2048];

const muat = async (svg: string): Promise<HTMLImageElement> => {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
};

/** PNG selebar px; tingginya bertambah bila ada ajakan. */
export const buatPng = async (r: Rancangan, px: number): Promise<Blob> => {
  const { svg, w, h } = gambarQr(r, px);
  const img = await muat(svg);
  const c = document.createElement('canvas');
  c.width = px;
  c.height = Math.round((px * h) / w);
  const g = c.getContext('2d', { alpha: false });
  if (!g) throw new Error('Gambar QR gagal dibuat');
  g.fillStyle = r.latar;
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'));
  c.width = c.height = 0; // lepaskan memori canvas segera (penting di Safari)
  if (!b) throw new Error('Gambar QR gagal dibuat');
  return b;
};

/** PDF A4 tegak dengan QR selebar 14 cm di tengah (sekitar 370 dpi). jsPDF baru dimuat di sini. */
export const buatPdf = async (r: Rancangan): Promise<Blob> => {
  const [{ jsPDF }, png] = await Promise.all([import('jspdf'), buatPng(r, 2048)]);
  const { w, h } = gambarQr(r);
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  pdf.setProperties({ title: 'QR Code', creator: 'Praktisin' });
  const lebar = 140, tinggi = (lebar * h) / w;
  pdf.addImage(new Uint8Array(await png.arrayBuffer()), 'PNG', (210 - lebar) / 2, (297 - tinggi) / 2, lebar, tinggi, undefined, 'FAST');
  return pdf.output('blob');
};

/** Baca logo unggahan: jenis diperiksa dari isinya, lalu diperkecil. Melempar Error berisi pesan untuk pengguna. */
export const bacaLogo = async (file: File): Promise<Logo> => {
  const salah = masalahLogo(new Uint8Array(await file.slice(0, 1024).arrayBuffer()), file.size);
  if (salah) throw new Error(salah);
  const bmp = await createImageBitmap(file).catch(() => { throw new Error('Gambar tidak bisa dibaca. Coba berkas lain.'); });
  const m = Math.min(1, 400 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * m));
  c.height = Math.max(1, Math.round(bmp.height * m));
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return { src: c.toDataURL('image/png'), w: c.width, h: c.height };
};
