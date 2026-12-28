/* Pengolah video di Worker: mediabunny membaca dan menulis bertahap, WebCodecs milik browser yang mengompres. */
import {
  canEncodeAudio, Conversion, EncodedPacketSink, Input, Logging, LogLevel, MovOutputFormat, MP4, Mp4OutputFormat, Output, QTFF, Quality, StreamTarget, VideoSampleSink, WavOutputFormat, WAVE, WEBM, WebMOutputFormat, BlobSource,
  type ConversionOptions, type InputAudioTrack, type InputVideoTrack, type OutputFormat,
} from 'mediabunny';
import { GalatFile, kenali, latin, TERPOTONG, tolakan, type Jenis } from '../gambar/jenis';
import { lajuMutu, lajuTarget, lajuTerendah, perkiraan, targetTerkecil, ukuranHasil, type MutuVideo, type Sumber } from './mutu';
import { Penampung } from './penampung';
import { kurang, pastikanLengkap } from './utuh';

Logging.level = LogLevel.Silent;

export interface InfoVideo {
  wadah: 'mp4' | 'mov' | 'webm';
  /** ukuran tampil, sesudah putaran dari file diterapkan */
  w: number; h: number; detik: number; fps: number; frame: number;
  /** laju bit video */
  laju: number; codec: string;
  hdr: boolean;
  /** browser ini benar-benar bisa membuka gambarnya */
  terbuka: boolean;
  suara: { codec: string; laju: number; /** bisa disalin utuh ke MP4 */ salin: boolean } | null;
  /** posisi frame kunci, detik */
  kunci: number[];
  catatan: string[];
}
export type PerintahVideo =
  | { apa: 'periksa'; file: File }
  | { apa: 'kompres'; file: File; mutu: MutuVideo; target: number | null; sisi: number | null }
  | { apa: 'potong'; file: File; awal: number; akhir: number; tepat: boolean }
  | { apa: 'audio'; file: File; ke: 'm4a' | 'wav' };
export interface HasilVideo {
  blob: Blob; ext: 'mp4' | 'mov' | 'webm' | 'm4a' | 'wav'; detik: number; w: number; h: number;
  /** hasilnya tidak lebih kecil, jadi file asli dipertahankan */
  asli: boolean;
  catatan: string[];
}
export interface JawabanVideo { periksa: InfoVideo; kompres: HasilVideo; potong: HasilVideo; audio: HasilVideo }
export type MajuVideo = (p: number, ulang: number) => void;

const RUSAK = 'Video ini rusak dan tidak bisa dibaca. Coba salin ulang dari sumbernya.';
const HDR = 'Video ini HDR. Mengubahnya ke warna biasa di browser bisa membuat warnanya pucat, jadi tidak diproses. Di iPhone, matikan HDR di Pengaturan, Kamera, Rekam Video, atau ekspor versi SDR dari aplikasi videomu.';
const TIDAK_TERBUKA = 'Browser ini tidak bisa membuka gambar di video ini. Coba di Safari atau Chrome versi terbaru. Untuk video iPhone, pilih Paling Kompatibel di Pengaturan, Kamera, Format.';
const GAGAL = 'Perangkat ini gagal mengolah videonya. Tutup aplikasi lain lalu coba lagi, atau pilih resolusi yang lebih kecil.';
const SALIN = ['aac', 'mp3', 'ac3', 'eac3'];

const bukan = (j: Jenis) => (j === 'kosong' ? tolakan(j) : j === 'lain' ? 'File ini bukan video MP4, MOV, atau WebM. Pilih file lain.' : 'File ini bukan video. Pilih file MP4, MOV, atau WebM.');
/** Jenis dari isi file; ekstensinya tidak dipercaya. */
const pastikanVideo = async (file: File) => {
  const b = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  if (latin(b, 0, 4) === '\x1a\x45\xdf\xa3') {
    if (!latin(b).includes('webm')) throw new GalatFile('Video MKV belum bisa dipakai. Ubah dulu ke MP4 di aplikasi videomu.');
  } else if (/^(moov|mdat|wide|free|skip|pnot)$/.test(latin(b, 4, 8))) return; // MOV lama tanpa ftyp
  else {
    const j = kenali(b);
    if (j !== 'video') throw new GalatFile(bukan(j));
  }
};

const baca = (file: File) => new Input({ source: new BlobSource(file), formats: [MP4, QTFF, WEBM] });
/** Trek suara pertama yang formatnya dikenal. iPhone juga menyimpan suara spasial yang tidak dikenal browser. */
const pilihSuara = async (I: Input) => {
  const L = await I.getAudioTracks();
  for (const t of L) if (await t.getCodec()) return { suara: t, L };
  return { suara: null, L };
};
const laju = async (t: InputVideoTrack | InputAudioTrack) => {
  const s = await t.computePacketStats();
  return { bit: s.averageBitrate, fps: s.averagePacketRate, n: s.packetCount };
};
/** Paket terakhir dibaca beserta isinya: file yang belum selesai disalin sudah berakhir sebelum itu. */
const pastikanUtuh = async (t: InputVideoTrack | InputAudioTrack) => {
  const p = await new EncodedPacketSink(t).getPacket(Infinity).catch(() => null);
  if (!p || !p.data.length || p.data.length < p.byteLength) throw new GalatFile(TERPOTONG);
};

const periksa = async (file: File): Promise<InfoVideo> => {
  await pastikanVideo(file);
  const { detik: janji } = await pastikanLengkap(file);
  using I = baca(file);
  try {
    const mime = await I.getMimeType(), v = await I.getPrimaryVideoTrack(), { suara: a, L } = await pilihSuara(I);
    if (!v) throw new GalatFile(L.length ? 'File ini hanya berisi suara, tidak ada videonya.' : RUSAK);
    await pastikanUtuh(v);
    const awal = await v.getFirstTimestamp(), detik = await v.computeDuration() - Math.max(0, awal), s = await laju(v), sa = a ? await laju(a) : null;
    if (!(detik > 0) || !s.n) throw new GalatFile(RUSAK);
    // panjang menurut header; WebM menyebut satu angka untuk semua trek
    const T = a ? [v, a] : [v], webm = mime.startsWith('video/webm'), ada = await I.computeDuration(T);
    if (kurang(janji, ada) || (webm && kurang(await I.getDurationFromMetadata(), Math.max(ada, await I.computeDuration())))) throw new GalatFile(TERPOTONG);
    if (!webm) for (const t of T) if (kurang(await t.getDurationFromMetadata(), await t.computeDuration())) throw new GalatFile(TERPOTONG);
    let hdr = await v.hasHighDynamicRange(), terbuka = await v.canDecode().catch(() => false);
    if (terbuka) try {
      using f = await new VideoSampleSink(v).getSample(Math.max(0, awal));
      terbuka = !!f;
      hdr ||= ['pq', 'hlg'].includes(String(f?.colorSpace.transfer));
    } catch { terbuka = false; }
    hdr ||= /^dv/.test(await v.getCodecParameterString() ?? '');
    const kunci: number[] = [], K = new EncodedPacketSink(v);
    for (let p = await K.getFirstKeyPacket({ metadataOnly: true }); p; p = await K.getNextKeyPacket(p, { metadataOnly: true })) kunci.push(p.timestamp);
    const codec = await a?.getCodec();
    return {
      wadah: webm ? 'webm' : mime.startsWith('video/quicktime') ? 'mov' : 'mp4',
      w: await v.getDisplayWidth(), h: await v.getDisplayHeight(), detik, fps: s.fps, frame: s.n, laju: s.bit, codec: await v.getCodec() ?? '', hdr, terbuka, kunci,
      suara: codec ? { codec, laju: sa!.bit, salin: SALIN.includes(codec) } : null,
      catatan: [
        L.length > 1 ? 'Ada beberapa trek suara. Yang dipakai trek utamanya; suara spasial tidak ikut.' : L.length && !codec ? 'Format suaranya tidak dikenal, jadi suaranya tidak bisa diolah.' : '',
      ].filter(Boolean),
    };
  } catch (e) {
    if (e instanceof GalatFile) throw e;
    // daftar isi MP4 yang tidak ada berarti perekaman atau penyalinannya belum selesai
    throw new GalatFile(/moov|EOF|end of|out of bounds/i.test(String(e)) ? TERPOTONG : RUSAK);
  }
};

/** AAC dibuat browser bila bisa. Selain itu oleh encoder FFmpeg (LGPL) dari situs ini, yang dimuat hanya saat dibutuhkan. */
const siapkanAac = async () => {
  if (await canEncodeAudio('aac')) return;
  const { registerAacEncoder } = await import('@mediabunny/aac-encoder').catch(() => { throw new GalatFile('Pengolah suara gagal dimuat. Periksa koneksi internetmu, lalu coba lagi.'); });
  registerAacEncoder();
};

const FORMAT = { mp4: () => new Mp4OutputFormat({ fastStart: false }), m4a: () => new Mp4OutputFormat({ fastStart: false }), mov: () => new MovOutputFormat({ fastStart: false }), webm: () => new WebMOutputFormat(), wav: () => new WavOutputFormat() } satisfies Record<HasilVideo['ext'], () => OutputFormat>;
const MIME = { mp4: 'video/mp4', m4a: 'audio/mp4', mov: 'video/quicktime', webm: 'video/webm', wav: 'audio/wav' };

/** Satu kali olah: keterangan file asal (lokasi, tanggal, alat) tidak disalin, dan tidak ada trek yang hilang diam-diam.
    Dihentikan lebih awal bila hasilnya pasti melewati `atap` byte; yang dikembalikan lalu perkiraan ukurannya. */
const olah = async (file: File, ext: HasilVideo['ext'], o: { video: ConversionOptions['video'] & object; audio: ConversionOptions['audio'] & object } & Pick<ConversionOptions, 'trim' | 'copy'>, maju: (p: number) => void, atap = Infinity): Promise<Blob | number> => {
  using I = baca(file);
  const { suara } = await pilihSuara(I), v = await I.getPrimaryVideoTrack(), P = new Penampung();
  const keluar = new Output({
    format: FORMAT[ext](),
    target: new StreamTarget(new WritableStream({ write: (c) => P.tulis(c.position, c.data as Uint8Array<ArrayBuffer>) }), { chunked: true, chunkSize: 8 * 1024 ** 2 }),
  });
  const K = await Conversion.init({
    input: I, output: keluar, tags: {}, showWarnings: false, trim: o.trim, copy: o.copy,
    video: (t) => (t.id === v?.id ? o.video as object : { discard: true }),
    audio: (t) => (t.id === suara?.id ? o.audio as object : { discard: true }),
  });
  for (const d of K.discardedTracks) if (d.reason !== 'discarded_by_user') {
    if (d.track.type === 'video') throw new GalatFile(d.reason === 'no_encodable_target_codec' ? 'Perangkat ini tidak bisa membuat video H.264 pada resolusi ini. Pilih resolusi yang lebih kecil.' : TIDAK_TERBUKA);
    throw new GalatFile(`Browser ini tidak bisa mengolah suara ${(await suara?.getCodec())?.toUpperCase() ?? ''} di video ini. Coba di Chrome atau Edge versi terbaru.`);
  }
  if (!K.isValid) throw new GalatFile(RUSAK);
  let lalu = 0, lebih = 0;
  K.onProgress = (p) => {
    if (!lebih && p > 0.3 && P.panjang / p > atap * 1.1) { lebih = P.panjang / p; void K.cancel(); }
    const t = Date.now();
    if (t - lalu > 150 || p === 1) { lalu = t; maju(Math.min(1, p)); }
  };
  try { await K.execute(); } catch (e) { if (lebih) return lebih; throw e; }
  return P.blob(MIME[ext]);
};

const utuh = async (...a: Parameters<typeof olah>) => await olah(...a) as Blob; // tanpa atap tidak pernah dihentikan

/** Hasil dibuka kembali sebelum dinyatakan berhasil. */
const teliti = async (blob: Blob, harap: { w?: number; h?: number; detik: number; geser: number; suara: boolean; buka: boolean }) => {
  const salah = () => new GalatFile('Hasilnya tidak lolos pemeriksaan, jadi tidak disimpan. Coba lagi, atau pakai browser lain.');
  using I = new Input({ source: new BlobSource(blob), formats: [MP4, QTFF, WEBM, WAVE] });
  const v = await I.getPrimaryVideoTrack(), a = await I.getPrimaryAudioTrack(), utama = harap.w ? v : a;
  if (!utama || !!a !== harap.suara) throw salah();
  await pastikanUtuh(utama);
  const detik = await utama.computeDuration() - Math.max(0, await utama.getFirstTimestamp());
  if (Math.abs(detik - harap.detik) > harap.geser) throw salah();
  if (v) {
    if (await v.getDisplayWidth() !== harap.w || await v.getDisplayHeight() !== harap.h) throw salah();
    if (harap.buka) { using f = await new VideoSampleSink(v).getSample(await v.getFirstTimestamp()); if (!f) throw salah(); }
  }
  return detik;
};

const pastikanWarna = (x: InfoVideo) => {
  if (x.hdr) throw new GalatFile(HDR);
  if (!x.terbuka) throw new GalatFile(TIDAK_TERBUKA);
};
const sumber = (x: InfoVideo, w: number, h: number): Sumber => ({ w, h, fps: x.fps, detik: x.detik, laju: x.laju, suara: x.suara ? (x.suara.salin ? x.suara.laju : 160e3) : 0 });
const opsiVideo = (w: number, h: number, x: InfoVideo, bit: number) => ({
  codec: 'avc' as const, forceTranscode: true, quality: new Quality({ bitrate: Math.round(bit), bitrateMode: 'variable' }),
  ...(w === x.w && h === x.h ? {} : { width: w, height: h, fit: 'fill' as const }),
});
const opsiSuara = (x: InfoVideo) => (x.suara?.salin ? {} : { codec: 'aac' as const, quality: new Quality({ bitrate: 160e3 }) });
const catatanSuara = (x: InfoVideo) => (x.suara && !x.suara.salin ? [`Suara ${x.suara.codec.toUpperCase()} diubah ke AAC supaya bisa diputar di semua perangkat.`] : []);

const kompres = async ({ file, mutu, target, sisi }: Extract<PerintahVideo, { apa: 'kompres' }>, maju: MajuVideo): Promise<HasilVideo> => {
  const x = await periksa(file);
  pastikanWarna(x);
  const [w, h] = ukuranHasil(x.w, x.h, sisi), s = sumber(x, w, h);
  const asli = (alasan: string): HasilVideo => ({ blob: file, ext: x.wadah, detik: x.detik, w: x.w, h: x.h, asli: true, catatan: [alasan] });
  if (target && file.size <= target) return asli('Ukuran videonya sudah di bawah target.');
  let bit = target ? lajuTarget(s, target) : lajuMutu(s, mutu);
  if (target && bit < lajuTerendah(s)) throw new GalatFile(`Target itu terlalu kecil untuk video ini. Pilih minimal ${targetTerkecil(s)} MB${Math.min(w, h) > 480 ? ', atau kurangi resolusinya' : ''}.`);
  if (!target && perkiraan(s, bit) >= file.size * 0.95) return asli('Videonya sudah ringkas. Mengompresnya pada pilihan ini hanya menurunkan kualitas tanpa memperkecil ukurannya.');
  if (x.suara && !x.suara.salin) await siapkanAac();
  for (let ke = 1, lalu = Infinity; ; ke++) {
    const jadi = await olah(file, 'mp4', { video: opsiVideo(w, h, x, bit), audio: opsiSuara(x) }, (p) => maju(p, ke), target ?? file.size), besar = typeof jadi === 'number' ? jadi : jadi.size;
    if (target && besar > target) {
      // Encoder boleh berayun di atas laju yang diminta; dicoba lagi lebih rendah, bukan dibiarkan melebihi target. Bila ukurannya
      // tidak lagi turun, encoder perangkat ini sudah di batas terendahnya.
      const mentok = besar > lalu * 0.95;
      lalu = besar;
      bit *= target / besar * 0.93;
      if (!mentok && ke < 4 && bit >= lajuTerendah(s) * 0.4) continue;
      throw new GalatFile(`Target itu tidak tercapai di perangkat ini. Pilih minimal ${Math.max(targetTerkecil(s), Math.ceil(besar * 1.05 / 1e6))} MB, atau kurangi resolusinya.`);
    }
    if (typeof jadi === 'number' || besar >= file.size * 0.98) return asli('Hasil kompresnya tidak lebih kecil, jadi video aslinya dipertahankan. Untuk ukuran yang lebih kecil, kurangi resolusinya.');
    const blob = jadi, jauh = !target && besar > perkiraan(s, bit) * 1.4;
    const detik = await teliti(blob, { w, h, detik: x.detik, geser: 0.25, suara: !!x.suara, buka: true });
    return { blob, ext: 'mp4', detik, w, h, asli: false, catatan: [...(w === x.w && h === x.h || sisi ? [] : ['Sisi ganjil dibulatkan satu piksel karena H.264 membutuhkan ukuran genap.']), ...catatanSuara(x), ...(jauh ? ['Hasilnya lebih besar dari perkiraan karena gambarnya sulit dikompres di browser ini. Untuk ukuran yang lebih kecil, kurangi resolusinya.'] : [])] };
  }
};

const potong = async ({ file, awal, akhir, tepat }: Extract<PerintahVideo, { apa: 'potong' }>, maju: MajuVideo): Promise<HasilVideo> => {
  const x = await periksa(file);
  if (tepat) {
    pastikanWarna(x);
    const [w, h] = ukuranHasil(x.w, x.h), s = sumber(x, w, h);
    await siapkanAac();
    const blob = await utuh(file, 'mp4', { trim: { start: awal, end: akhir }, video: opsiVideo(w, h, x, lajuMutu(s, 'tinggi')), audio: opsiSuara(x) }, (p) => maju(p, 1));
    const detik = await teliti(blob, { w, h, detik: akhir - awal, geser: 1.6 / Math.max(1, x.fps), suara: !!x.suara, buka: true });
    return { blob, ext: 'mp4', detik, w, h, asli: false, catatan: catatanSuara(x) };
  }
  // `awal` sudah berupa frame kunci. PCM dan ProRes tidak lazim di MP4, jadi wadahnya dipertahankan.
  const ext = x.wadah === 'mov' && !/^prores/.test(x.codec) && (!x.suara || x.suara.salin) ? 'mp4' : x.wadah;
  const blob = await utuh(file, ext, { trim: { start: awal, end: akhir }, copy: { mode: 'forced', shiftTolerance: Infinity, boundaryPolicy: 'shrink' }, video: {}, audio: {} }, (p) => maju(p, 1));
  const detik = await teliti(blob, { w: x.w, h: x.h, detik: akhir - awal, geser: Math.max(0.15, 4 / Math.max(1, x.fps)), suara: !!x.suara, buka: x.terbuka });
  return { blob, ext, detik, w: x.w, h: x.h, asli: false, catatan: [] };
};

const audio = async ({ file, ke }: Extract<PerintahVideo, { apa: 'audio' }>, maju: MajuVideo): Promise<HasilVideo> => {
  const x = await periksa(file);
  if (!x.suara) throw new GalatFile(x.catatan[0] ?? 'Video ini tidak punya suara, jadi tidak ada yang bisa diambil.');
  const salin = ke === 'm4a' && x.suara.codec === 'aac';
  if (ke === 'm4a' && !salin) await siapkanAac();
  const blob = await utuh(file, ke, { video: { discard: true }, copy: salin ? { mode: 'forced', shiftTolerance: Infinity } : undefined, audio: ke === 'wav' ? { codec: 'pcm-s16' } : salin ? {} : { codec: 'aac', quality: new Quality({ bitrate: 192e3 }) } }, (p) => maju(p, 1));
  const detik = await teliti(blob, { detik: x.detik, geser: Math.max(1, x.detik * 0.05), suara: true, buka: false });
  return { blob, ext: ke, detik, w: 0, h: 0, asli: false, catatan: ke === 'wav' ? [] : [salin ? 'Suara disalin apa adanya dari video.' : `Suara aslinya ${x.suara.codec.toUpperCase()}, jadi dikompres ulang ke AAC.`] };
};

export const kerjakan = async (p: PerintahVideo, maju: MajuVideo): Promise<JawabanVideo[PerintahVideo['apa']]> => {
  try {
    return await (p.apa === 'periksa' ? periksa(p.file) : p.apa === 'kompres' ? kompres(p, maju) : p.apa === 'potong' ? potong(p, maju) : audio(p, maju));
  } catch (e) {
    if (e instanceof GalatFile) throw e;
    if ((e as Error)?.name === 'NotReadableError' || (e as Error)?.name === 'NotFoundError') throw new GalatFile('Videonya tidak bisa dibaca lagi. Mungkin sudah dipindah atau belum selesai diunduh dari iCloud. Pilih ulang filenya.');
    throw new GalatFile(GAGAL);
  }
};
