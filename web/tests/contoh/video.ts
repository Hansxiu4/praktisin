/* Pembuat dan pembaca video contoh untuk uji. Videonya digambar di canvas halaman kosong dan dikompres browser yang diuji, tanpa
   rekaman sungguhan. Tiap frame memuat nomornya sebagai kotak hitam-putih, empat sudut berwarna (untuk arah), dan bintik acak
   supaya ukurannya realistis; suaranya berbunyi tepat di awal tiap detik. */
import type { Browser, BrowserContext, Page } from '@playwright/test';

export interface OpsiVideo {
  w?: number; h?: number; fps?: number; detik?: number;
  /** H.264 di MP4 atau MOV, VP8 di WebM atau MKV */
  wadah?: 'mp4' | 'mov' | 'webm' | 'mkv' | 'm4a';
  suara?: 'aac' | 'opus' | 'pcm-s16' | null;
  putar?: 0 | 90 | 180 | 270;
  /** jarak frame kunci, detik */
  kunci?: number;
  /** frame rate berubah-ubah: tiap frame ketiga dilewati */
  vfr?: boolean;
  /** ditandai HLG BT.2020 */
  hdr?: boolean;
  /** laju bit video */
  laju?: number;
  /** letak daftar isi: MP4/MOV dengan moov di depan atau berfragmen, WebM tanpa ukuran seperti rekaman browser */
  susun?: 'depan' | 'fragmen' | 'siaran';
  /** lokasi dan alat, seperti dari HP */
  gps?: boolean;
}
export interface IsiVideo {
  wadah: string; w: number; h: number; codec: string | null; detik: number;
  /** nomor frame yang terbaca dari gambarnya, dan waktunya */
  nomor: number[]; waktu: number[];
  /** nomor urut frame kunci */
  kunci: number[];
  /** warna rata-rata di empat sudut tampilan: kiri atas, kanan atas, kiri bawah, kanan bawah */
  sudut: string[];
  suara: { codec: string | null; detik: number; bunyi: number[]; /** ukuran tiap paket sejak detik 0 (paket pemanasan encoder sebelumnya tidak terdengar), untuk membuktikan salinan utuh */ paket: number[] } | null;
}

const HALAMAN = 'http://localhost/contoh/';
let ruang: { b: Browser; c: BrowserContext; p: Page } | null = null;
/** Halaman terpisah dari halaman yang diuji, dengan pustaka dari node_modules. Dipakai ulang selama satu proses uji. */
const bengkel = async (b: Browser): Promise<Page> => {
  if (ruang?.b === b && !ruang.p.isClosed()) return ruang.p;
  const c = await b.newContext({ baseURL: HALAMAN });
  await c.route('**/*', async (r) => {
    const u = new URL(r.request().url()).pathname;
    if (u === '/contoh/') return r.fulfill({ contentType: 'text/html', body: '<!doctype html><script type="importmap">{"imports":{"mediabunny":"/contoh/mb.mjs"}}</script>' });
    if (u === '/contoh/mb.mjs') return r.fulfill({ contentType: 'text/javascript', path: 'node_modules/mediabunny/dist/bundles/mediabunny.min.mjs' });
    if (u === '/contoh/aac.mjs') return r.fulfill({ contentType: 'text/javascript', path: 'node_modules/@mediabunny/aac-encoder/dist/bundles/mediabunny-aac-encoder.min.mjs' });
    return r.fulfill({ status: 404 });
  });
  const p = await c.newPage();
  await p.goto(HALAMAN);
  await p.evaluate(async () => {
    const jalur = '/contoh/mb.mjs', M = await import(/* webpackIgnore: true */ jalur), jalurAac = '/contoh/aac.mjs';
    if (!(await M.canEncodeAudio('aac'))) (await import(/* webpackIgnore: true */ jalurAac)).registerAacEncoder();
    Object.assign(window, { M });
  });
  ruang = { b, c, p };
  return p;
};

/* Bentuk pustaka di halaman uji, hanya untuk pemeriksa tipe. */
type MB = typeof import('mediabunny');
const simpanan = new Map<string, Buffer>();

export const video = async (b: Browser, o: OpsiVideo = {}): Promise<Buffer> => {
  const kunci = JSON.stringify(o), ada = simpanan.get(kunci);
  if (ada) return ada;
  const s = await (await bengkel(b)).evaluate(async (o) => {
    const M = (window as unknown as { M: MB }).M;
    const { w = 320, h = 180, fps = 30, detik = 3, wadah = 'mp4', suara = wadah === 'webm' || wadah === 'mkv' ? 'opus' : 'aac', putar = 0, kunci = 1, vfr, hdr, laju = 2.5e6, gps, susun } = o, fastStart = susun === 'depan' ? 'in-memory' as const : susun === 'fragmen' ? 'fragmented' as const : false as const;
    const T = new M.BufferTarget(), iso = wadah === 'mp4' || wadah === 'm4a';
    const F = iso ? new M.Mp4OutputFormat({ fastStart }) : wadah === 'mov' ? new M.MovOutputFormat({ fastStart }) : wadah === 'webm' ? new M.WebMOutputFormat({ appendOnly: susun === 'siaran' }) : new M.MkvOutputFormat();
    const O = new M.Output({ format: F, target: T });
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { alpha: false })!;
    const V = wadah === 'm4a' ? null : new M.CanvasSource(c, { codec: iso || wadah === 'mov' ? 'avc' : 'vp8', quality: new M.Quality({ bitrate: laju }), keyFrameInterval: kunci, sizeChangeBehavior: 'passThrough' });
    if (V) O.addVideoTrack(V, { rotation: putar });
    const A = suara ? new M.AudioSampleSource(suara === 'pcm-s16' ? { codec: suara } : { codec: suara, quality: new M.Quality({ bitrate: 96e3 }) }) : null;
    if (A) O.addAudioTrack(A);
    if (gps) O.setMetadataTags({ title: 'RAHASIA', comment: 'RAHASIA', date: new Date('2020-01-02'), raw: { '©xyz': '-06.2000+106.8000/', '©mak': 'ALAT-RAHASIA' } });
    await O.start();
    const bintik = g.createImageData(w, h), u = Math.max(8, Math.floor(w / 20));
    let s = 7;
    for (let i = 0, n = Math.round(detik * fps); i < n; i++) {
      const t = i / fps;
      if (V && !(vfr && i % 3 === 2)) {
        for (let k = 0; k < bintik.data.length; k += 4) { s = s * 1103515245 + 12345 & 0x7fffffff; const v = 90 + (s >> 16) % 70; bintik.data[k] = v; bintik.data[k + 1] = v; bintik.data[k + 2] = v; bintik.data[k + 3] = 255; }
        g.putImageData(bintik, 0, 0);
        for (const [x, y, warna] of [[0, 0, '#d00000'], [w - 2 * u, 0, '#00a000'], [0, h - 2 * u, '#0000d0'], [w - 2 * u, h - 2 * u, '#d0d000']] as const) { g.fillStyle = warna; g.fillRect(x, y, 2 * u, 2 * u); }
        for (let k = 0; k < 11; k++) { g.fillStyle = i >> k & 1 ? '#fff' : '#000'; g.fillRect((3 + k) * u, h / 2 - u, u, 2 * u); }
        await V.add(t, vfr && i % 3 === 1 ? 2 / fps : 1 / fps);
      }
      if (A && i % fps === 0) {
        const R = 48000, L = Math.round(Math.min(1, detik - t) * R), d = new Float32Array(L * 2);
        for (let k = 0; k < L; k++) d[2 * k] = d[2 * k + 1] = k < R * 0.1 ? 0.6 * Math.sin(2 * Math.PI * 1000 * k / R + Math.PI / 2) : 0;
        const x = new M.AudioSample({ data: d, format: 'f32', numberOfChannels: 2, sampleRate: R, timestamp: t });
        await A.add(x);
        x.close();
      }
    }
    await O.finalize();
    let isi = T.buffer!;
    if (hdr) { // paket yang sama dibungkus ulang dengan keterangan warna HDR
      const I = new M.Input({ source: new M.BufferSource(isi), formats: M.ALL_FORMATS }), v = (await I.getPrimaryVideoTrack())!, T2 = new M.BufferTarget();
      const O2 = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: false }), target: T2 }), V2 = new M.EncodedVideoPacketSource('avc');
      O2.addVideoTrack(V2);
      await O2.start();
      const decoderConfig = { ...(await v.getDecoderConfig())!, colorSpace: { primaries: 'bt2020', transfer: 'hlg', matrix: 'bt2020-ncl', fullRange: false } } as unknown as VideoDecoderConfig;
      for await (const p of new M.EncodedPacketSink(v).packets()) await V2.add(p, { decoderConfig });
      await O2.finalize();
      isi = T2.buffer!;
    }
    let t = '';
    const b = new Uint8Array(isi);
    for (let i = 0; i < b.length; i += 32768) t += String.fromCharCode(...b.subarray(i, i + 32768));
    return btoa(t);
  }, o);
  const B = Buffer.from(s, 'base64');
  simpanan.set(kunci, B);
  return B;
};

/** Buka video dengan pembaca yang sama untuk file asal dan hasil. */
export const bacaVideo = async (b: Browser, isi: Buffer): Promise<IsiVideo> => (await bengkel(b)).evaluate(async (s) => {
  const M = (window as unknown as { M: MB }).M, I = new M.Input({ source: new M.BlobSource(await (await fetch('data:;base64,' + s)).blob()), formats: M.ALL_FORMATS });
  const v = await I.getPrimaryVideoTrack(), a = await I.getPrimaryAudioTrack(), nomor: number[] = [], waktu: number[] = [], sudut: string[] = [], kunci: number[] = [];
  const w = v ? await v.getDisplayWidth() : 0, h = v ? await v.getDisplayHeight() : 0;
  if (v) {
    const c = document.createElement('canvas'), W = c.width = w, H = c.height = h, g = c.getContext('2d', { willReadFrequently: true })!, u = Math.max(8, Math.floor(w / 20)), z = 16;
    for await (const f of new M.VideoSampleSink(v).samples()) {
      f.draw(g, 0, 0, W, H);
      const p = (x: number, y: number) => g.getImageData(Math.round(x), Math.round(y), 1, 1).data;
      let n = 0;
      for (let k = 0; k < 11; k++) if (p((3.5 + k) * u, H / 2)[1] > 128) n |= 1 << k;
      nomor.push(n);
      waktu.push(f.timestamp);
      if (!sudut.length) for (const [x, y] of [[z / 2, z / 2], [W - z / 2, z / 2], [z / 2, H - z / 2], [W - z / 2, H - z / 2]]) { const [r, gg, bb] = p(x, y); sudut.push(r > 120 ? (gg > 120 ? 'kuning' : 'merah') : gg > 90 ? 'hijau' : bb > 120 ? 'biru' : `${r},${gg},${bb}`); }
      f.close();
    }
  }
  let urut = 0;
  if (v) for await (const p of new M.EncodedPacketSink(v).packets()) { if (p.type === 'key') kunci.push(urut); urut++; }
  const bunyi: number[] = [], paket: number[] = [];
  if (a) {
    let diam = 1;
    for await (const x of new M.AudioSampleSink(a).samples()) {
      const d = new Float32Array(x.allocationSize({ planeIndex: 0, format: 'f32-planar' }) / 4);
      x.copyTo(d, { planeIndex: 0, format: 'f32-planar' });
      for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > 0.25) { if (diam > 0.3) bunyi.push(x.timestamp + i / x.sampleRate); diam = 0; } else diam += 1 / x.sampleRate;
      x.close();
    }
    for await (const p of new M.EncodedPacketSink(a).packets()) if (p.timestamp > -0.001) paket.push(p.byteLength);
  }
  return {
    wadah: await I.getMimeType(), w, h, codec: v ? await v.getCodec() : null, detik: v ? await v.computeDuration() - await v.getFirstTimestamp() : 0, nomor, waktu, sudut, kunci,
    suara: a ? { codec: await a.getCodec(), detik: await a.computeDuration(), bunyi, paket } : null,
  };
}, isi.toString('base64'));
