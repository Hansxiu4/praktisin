/* Daftar tools (/tools/<slug>/). Hanya metadata ringan: aman untuk pencarian dan navigasi.
   Komponen tool dipetakan di components/tools/ToolView.tsx dan panduannya di lib/tools/guides.ts, jadi berkas ini hanya
   boleh memakai `import type`. Tool yang belum ada tidak didaftarkan, juga tidak sebagai "segera hadir". */
import type { IconKey } from '@/components/Icon';
import type { WarnaTool } from '@/lib/documents/types';

export type FileKind = 'pdf' | 'jpg' | 'png' | 'webp' | 'xlsx' | 'csv' | 'heic' | 'dng' | 'mp4' | 'mov' | 'webm' | 'zip';

export interface ToolDef {
  /** tetap, tidak ikut berubah bila slug berubah */
  id: string;
  /** /tools/<slug>/ */
  slug: string;
  /** false: tidak ada halaman, tautan, pencarian, atau sitemap */
  live: boolean;
  name: string;
  /** breadcrumb dan kartu */
  short: string;
  desc: string;
  /** sinonim pencarian */
  keys: string;
  icon: IconKey;
  col: WarnaTool;
  group: 'gambar' | 'pdf' | 'teks' | 'qr' | 'massal' | 'video' | 'file';
  /** docs juga menampilkan tautan ke tool ini di panduan dokumennya */
  rel: { tools: string[]; docs: string[] };
  /** hanya untuk tool yang menerima file */
  accept?: { kinds: FileKind[]; maxFiles: number; maxFileBytes: number; maxTotalBytes: number };
}

/** Sama dengan BATAS di lib/tools/gambar/batas.ts (dijaga tests/unit/gambar.test.ts); Gabung PDF sama dengan BATAS_GABUNG,
    dan video sama dengan BATAS_VIDEO. */
const VIDEO: ToolDef['accept'] = { kinds: ['mp4', 'mov', 'webm'], maxFiles: 1, maxFileBytes: 1024 ** 3, maxTotalBytes: 1024 ** 3 };
/** Sama dengan BATAS_SATU_PDF. */
const SATU_PDF: ToolDef['accept'] = { kinds: ['pdf'], maxFiles: 1, maxFileBytes: 100 * 1024 ** 2, maxTotalBytes: 100 * 1024 ** 2 };
const GAMBAR = { maxFiles: 20, maxFileBytes: 25 * 1024 ** 2, maxTotalBytes: 100 * 1024 ** 2 };

/** Urutan tampil: beranda memakai enam pertama dan kaki halaman empat pertama, jadi yang paling umum dibutuhkan di depan. */
const ALL_TOOLS: ToolDef[] = [
  {
    id: 'gabungpdf', slug: 'gabung-pdf', live: true, name: 'Gabung PDF', short: 'Gabung PDF', icon: 'files', col: 'navy', group: 'pdf',
    desc: 'Satukan beberapa PDF dan gambar menjadi satu file. Pilih halaman dan atur urutannya.',
    keys: 'merge combine pdf satukan jadikan satu berkas lamaran lampiran ijazah halaman urutan',
    rel: { tools: ['gambarpdf', 'aturpdf', 'kecilpdf', 'kuncipdf', 'zip', 'sertifikatmassal'], docs: ['cv', 'lamaran'] }, accept: { kinds: ['pdf', 'jpg', 'png', 'webp'], maxFiles: 20, maxFileBytes: 50 * 1024 ** 2, maxTotalBytes: 100 * 1024 ** 2 },
  },
  {
    id: 'kecilpdf', slug: 'kompres-pdf', live: true, name: 'Kompres PDF', short: 'Kompres PDF', icon: 'file-down', col: 'green', group: 'pdf',
    desc: 'Kecilkan PDF hasil scan dan PDF berfoto. Teksnya tetap teks, bukan gambar.',
    keys: 'compress perkecil kecilkan ukuran pdf reduce size scan 100kb 200kb 500kb 1mb email unggah syarat',
    rel: { tools: ['gabungpdf', 'kompres'], docs: ['resmi'] }, accept: SATU_PDF,
  },
  {
    id: 'gambarpdf', slug: 'gambar-ke-pdf', live: true, name: 'Gambar ke PDF', short: 'Gambar ke PDF', icon: 'file-up', col: 'maroon', group: 'pdf',
    desc: 'Satukan JPG, PNG, dan WebP menjadi satu PDF. Atur urutan, kertas, dan margin; resolusi tetap.',
    keys: 'convert konversi foto scan jpeg jpg to pdf png webp gabung satukan lampiran',
    rel: { tools: ['gabungpdf', 'pdfgambar', 'pngjpg', 'jpgpng', 'heicjpg', 'dngjpg', 'kompres'], docs: ['lamaran', 'resmi'] }, accept: { kinds: ['jpg', 'png', 'webp'], ...GAMBAR },
  },
  {
    id: 'kompres', slug: 'kompres-gambar', live: true, name: 'Kompres Gambar', short: 'Kompres Gambar', icon: 'shrink', col: 'sky', group: 'gambar',
    desc: 'Perkecil ukuran file JPG, PNG, dan WebP, atau tentukan target seperti 200 KB. Resolusi tetap.',
    keys: 'compress perkecil kecilkan ukuran file foto 100kb 200kb 500kb 1mb reduce size webp syarat unggah cpns',
    rel: { tools: ['pngjpg', 'jpgpng', 'gambarpdf', 'kompresvideo', 'ubahukuran', 'kecilpdf', 'zip'], docs: ['sertifikat'] }, accept: { kinds: ['jpg', 'png', 'webp'], ...GAMBAR, maxFileBytes: 50 * 1024 ** 2 },
  },
  {
    id: 'pdfgambar', slug: 'pdf-ke-gambar', live: true, name: 'PDF ke Gambar', short: 'PDF ke Gambar', icon: 'images', col: 'purple', group: 'pdf',
    desc: 'Ubah halaman PDF menjadi JPG atau PNG pada 150, 300, atau 600 dpi.',
    keys: 'convert konversi pdf to jpg jpeg png image foto halaman 300 dpi resolusi tinggi',
    rel: { tools: ['aturpdf', 'gambarpdf'], docs: ['sertifikat'] }, accept: SATU_PDF,
  },
  {
    id: 'pasfoto', slug: 'pas-foto', live: true, name: 'Pas Foto', short: 'Pas Foto', icon: 'square-user-round', col: 'rose', group: 'gambar',
    desc: 'Buat pas foto 2x3, 3x4, dan 4x6 siap cetak, satuan atau satu lembar 4R dan A4.',
    keys: 'foto ukuran 2x3 3x4 4x6 cm 300 dpi cetak lembar 4r a4 ktp ijazah lamaran cpns passport photo close up',
    rel: { tools: ['ubahukuran'], docs: ['cv', 'lamaran'] }, accept: { kinds: ['jpg', 'png', 'webp'], ...GAMBAR, maxFiles: 1, maxTotalBytes: 25 * 1024 ** 2 },
  },
  {
    id: 'heicjpg', slug: 'heic-ke-jpg', live: true, name: 'HEIC ke JPG', short: 'HEIC ke JPG', icon: 'smartphone', col: 'pink', group: 'gambar',
    desc: 'Buka foto HEIC dari iPhone dan ubah menjadi JPG atau PNG dengan resolusi tetap.',
    keys: 'convert konversi ubah foto iphone ipad heif hif live photo apple heic to jpg jpeg png',
    rel: { tools: ['pngjpg', 'gambarpdf', 'dngjpg'], docs: ['lamaran'] }, accept: { kinds: ['heic'], ...GAMBAR },
  },
  {
    id: 'pngjpg', slug: 'png-ke-jpg', live: true, name: 'PNG ke JPG', short: 'PNG ke JPG', icon: 'file-image', col: 'emerald', group: 'gambar',
    desc: 'Ubah PNG menjadi JPG kualitas tertinggi dengan resolusi tetap, satu atau banyak sekaligus.',
    keys: 'convert konversi ubah gambar foto jpeg png to jpg screenshot tangkapan layar zip',
    rel: { tools: ['jpgpng', 'gambarpdf', 'heicjpg', 'kompres'], docs: ['cv'] }, accept: { kinds: ['png'], ...GAMBAR },
  },
  {
    id: 'qr', slug: 'qr-code', live: true, name: 'QR Code Generator', short: 'QR Code', icon: 'qr-code', col: 'violet', group: 'qr',
    desc: 'Buat QR untuk link, teks, WhatsApp, atau WiFi, lalu unduh sebagai PNG, SVG, atau PDF.',
    keys: 'barcode kode batang pindai scan wifi tautan menu stiker cetak',
    rel: { tools: ['whatsapp'], docs: [] },
  },
  {
    id: 'jpgpng', slug: 'jpg-ke-png', live: true, name: 'JPG ke PNG', short: 'JPG ke PNG', icon: 'image', col: 'indigo', group: 'gambar',
    desc: 'Ubah JPG menjadi PNG tanpa kehilangan detail tambahan. Resolusi tetap sama dengan aslinya.',
    keys: 'convert konversi ubah gambar foto jpeg jpg to png zip',
    rel: { tools: ['pngjpg', 'gambarpdf', 'kompres'], docs: ['sertifikat'] }, accept: { kinds: ['jpg'], ...GAMBAR },
  },
  {
    id: 'whatsapp', slug: 'link-whatsapp', live: true, name: 'Link WhatsApp', short: 'Link WhatsApp', icon: 'link', col: 'orange', group: 'teks',
    desc: 'Buat link wa.me dengan pesan pembuka, supaya pelanggan bisa langsung menghubungimu.',
    keys: 'wa wa.me chat tautan nomor hp pesan otomatis pelanggan',
    rel: { tools: ['qr'], docs: ['invoice'] },
  },
  {
    id: 'terbilang', slug: 'terbilang-rupiah', live: true, name: 'Terbilang Rupiah', short: 'Terbilang Rupiah', icon: 'spell-check', col: 'teal', group: 'teks',
    desc: 'Ubah angka menjadi tulisan huruf untuk kuitansi, invoice, dan cek.',
    keys: 'angka huruf kata ejaan nominal uang konversi pengubah sen',
    rel: { tools: [], docs: ['kuitansi'] },
  },
  {
    id: 'sertifikatmassal', slug: 'sertifikat-massal', live: true, name: 'Sertifikat Massal', short: 'Sertifikat Massal', icon: 'award', col: 'black', group: 'massal',
    desc: 'Buat sampai 500 sertifikat sekaligus dari daftar nama, CSV, atau Excel.',
    keys: 'piagam penghargaan banyak bulk mail merge excel xlsx csv daftar nama peserta webinar pelatihan seminar lomba',
    rel: { tools: ['gabungpdf', 'zip'], docs: ['sertifikat'] }, accept: { kinds: ['xlsx', 'csv'], maxFiles: 1, maxFileBytes: 5 * 1024 ** 2, maxTotalBytes: 5 * 1024 ** 2 },
  },
  {
    id: 'ubahukuran', slug: 'ubah-ukuran-gambar', live: true, name: 'Ubah Ukuran Gambar', short: 'Ubah Ukuran Gambar', icon: 'scaling', col: 'blue', group: 'gambar',
    desc: 'Ubah lebar dan tinggi gambar dalam piksel atau persen, lalu potong, putar, dan luruskan.',
    keys: 'resize crop pangkas potong foto rasio 1:1 4:5 16:9 9:16 piksel pixel persen dimensi rotate putar luruskan instagram story',
    rel: { tools: ['kompres', 'pasfoto'], docs: ['penawaran'] }, accept: { kinds: ['jpg', 'png', 'webp'], ...GAMBAR },
  },
  {
    id: 'aturpdf', slug: 'atur-pdf', live: true, name: 'Atur PDF', short: 'Atur PDF', icon: 'layout-grid', col: 'cyan', group: 'pdf',
    desc: 'Putar, hapus, urutkan, dan pisahkan halaman PDF sambil melihat gambar kecilnya.',
    keys: 'split pisah pecah pdf hapus halaman delete rotate putar reorder urutkan susun ekstrak extract ambil halaman organize',
    rel: { tools: ['gabungpdf', 'pdfgambar', 'nomorpdf'], docs: ['resmi'] }, accept: SATU_PDF,
  },
  {
    id: 'nomorpdf', slug: 'nomor-watermark-pdf', live: true, name: 'Nomor dan Watermark PDF', short: 'Nomor PDF', icon: 'stamp', col: 'brown', group: 'pdf',
    desc: 'Tambahkan nomor halaman, tulisan seperti RAHASIA, atau logo ke setiap halaman PDF.',
    keys: 'watermark tanda air cap stempel page number penomoran halaman nomor footer header logo draft salinan confidential',
    rel: { tools: ['aturpdf', 'kuncipdf'], docs: ['penawaran'] }, accept: SATU_PDF,
  },
  {
    id: 'kuncipdf', slug: 'kunci-pdf', live: true, name: 'Kunci PDF', short: 'Kunci PDF', icon: 'lock-keyhole', col: 'slate', group: 'pdf',
    desc: 'Beri sandi AES-256 pada PDF, atau lepas sandi dari PDF yang sandinya kamu tahu.',
    keys: 'password protect encrypt enkripsi proteksi sandi kata sandi gembok aman aes 256 lindungi lepas hapus buka unlock decrypt remove password',
    rel: { tools: ['nomorpdf', 'gabungpdf'], docs: ['resmi'] }, accept: SATU_PDF,
  },
  {
    id: 'dngjpg', slug: 'dng-ke-jpg', live: true, name: 'DNG ke JPG', short: 'DNG ke JPG', icon: 'aperture', col: 'amber', group: 'gambar',
    desc: 'Olah foto RAW berformat DNG menjadi JPG, PNG, atau PDF pada resolusi penuh.',
    keys: 'convert konversi ubah raw foto mentah kamera hp android proraw adobe dng to jpg jpeg png pdf',
    rel: { tools: ['heicjpg', 'gambarpdf'], docs: ['penawaran'] }, accept: { kinds: ['dng'], maxFiles: 10, maxFileBytes: 100 * 1024 ** 2, maxTotalBytes: 1000 * 1024 ** 2 },
  },
  {
    id: 'kompresvideo', slug: 'kompres-video', live: true, name: 'Kompres Video', short: 'Kompres Video', icon: 'clapperboard', col: 'red', group: 'video',
    desc: 'Perkecil ukuran video MP4, MOV, dan WebM, atau tentukan target dalam MB. Resolusi tetap.',
    keys: 'compress perkecil kecilkan ukuran video mp4 mov webm hp iphone 16mb 25mb kirim whatsapp email reduce size',
    rel: { tools: ['potongvideo', 'ambilaudio', 'kompres'], docs: [] }, accept: VIDEO,
  },
  {
    id: 'potongvideo', slug: 'potong-video', live: true, name: 'Potong Video', short: 'Potong Video', icon: 'scissors', col: 'fuchsia', group: 'video',
    desc: 'Ambil bagian video yang kamu perlukan, tanpa kompres ulang atau tepat di waktu pilihanmu.',
    keys: 'cut trim pangkas gunting durasi klip mp4 mov webm status story awal akhir',
    rel: { tools: ['kompresvideo', 'ambilaudio'], docs: [] }, accept: VIDEO,
  },
  {
    id: 'ambilaudio', slug: 'ambil-audio', live: true, name: 'Ambil Audio dari Video', short: 'Ambil Audio', icon: 'audio-lines', col: 'lime', group: 'video',
    desc: 'Simpan suara dari video sebagai M4A atau WAV. Suara AAC disalin tanpa dikompres ulang.',
    keys: 'extract ekstrak suara musik rekaman rapat video to audio m4a wav aac mp4 mov convert',
    rel: { tools: ['kompresvideo', 'potongvideo'], docs: [] }, accept: VIDEO,
  },
  {
    id: 'zip', slug: 'zip', live: true, name: 'Buat dan Buka ZIP', short: 'ZIP', icon: 'file-archive', col: 'olive', group: 'file',
    desc: 'Satukan banyak file menjadi satu ZIP, atau buka ZIP dan ambil file yang kamu perlukan.',
    keys: 'zip unzip ekstrak extract compress arsip archive rar kumpulkan bungkus file folder buka',
    rel: { tools: ['gabungpdf', 'kompres', 'sertifikatmassal'], docs: [] }, accept: { kinds: ['zip'], maxFiles: 100, maxFileBytes: 200 * 1024 ** 2, maxTotalBytes: 500 * 1024 ** 2 },
  },
];

export const TOOLS: ToolDef[] = ALL_TOOLS.filter((t) => t.live);

export const getToolBySlug = (slug: string): ToolDef | undefined => TOOLS.find((t) => t.slug === slug);
export const toolHref = (t: ToolDef): string => `/tools/${t.slug}/`;
export const toolsForDoc = (docId: string): ToolDef[] => TOOLS.filter((t) => t.rel.docs.includes(docId));

/** Breadcrumb halaman tool: dipakai tampilan dan data terstruktur BreadcrumbList. */
export const toolCrumbs = (t: ToolDef): [string, string?][] => [['Beranda', '/'], ['Tools', '/tools/'], [t.short]];

/** Halaman daftar /tools/ baru ditautkan (navbar, menu HP, beranda) dan diindeks bila isinya cukup. */
export const MIN_PUBLIC = 3;
export const toolsPublic = (L: ToolDef[] = TOOLS): boolean => L.length >= MIN_PUBLIC;
/** Kelompok di halaman /tools/, tanpa kelompok kosong. */
export const toolGroups = (L: ToolDef[] = TOOLS): [string, ToolDef[]][] =>
  ([['Gambar', ['gambar']], ['PDF', ['pdf']], ['Video', ['video']], ['Dokumen massal', ['massal']], ['File', ['file']], ['Teks dan QR', ['teks', 'qr']]] as [string, ToolDef['group'][]][])
    .map(([nama, g]): [string, ToolDef[]] => [nama, L.filter((t) => g.includes(t.group))]).filter(([, l]) => l.length);
/** Alamat tools untuk sitemap. */
export const indexedToolPaths = (L: ToolDef[] = TOOLS): string[] => [...(toolsPublic(L) ? ['/tools/'] : []), ...L.map(toolHref)];
