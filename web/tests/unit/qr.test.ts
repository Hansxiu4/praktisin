/* QR Code: isi tiap jenis, batas byte, kontras, logo, dan SVG. Matriksnya dibaca ulang dengan ZXing (wasm lokal). */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { beforeAll, describe, expect, it } from 'vitest';
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import { buatQr, gambarQr, MAKS_AJAKAN, MARGIN, type Qr } from '@/lib/tools/qr/gambar';
import { bacaLink, byteUtf8, isiWifi, MAKS_BYTE, periksaPanjang, type Wifi } from '@/lib/tools/qr/isi';
import { jenisLogo, MAKS_LOGO, masalahLogo } from '@/lib/tools/qr/logo';
import { GELAP, kontras, masalahWarna, TERANG } from '@/lib/tools/qr/warna';
import { linkWa } from '@/lib/tools/whatsapp/link';

beforeAll(async () => {
  await prepareZXingModule({ overrides: { wasmBinary: readFileSync(createRequire(import.meta.url).resolve('zxing-wasm/reader/zxing_reader.wasm')).buffer as ArrayBuffer }, fireImmediately: true });
});

/** Gambar matriks menjadi piksel (4 px per modul) lalu baca. */
const baca = async (q: Qr) => {
  const s = 4, w = (q.n + 2 * MARGIN) * s, data = new Uint8ClampedArray(w * w * 4).fill(255);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++)
    if (q.modul[Math.floor(y / s) - MARGIN]?.[Math.floor(x / s) - MARGIN]) data.fill(0, (y * w + x) * 4, (y * w + x) * 4 + 3);
  const [r] = await readBarcodes({ data, width: w, height: w, colorSpace: 'srgb' } as ImageData, { formats: ['QRCode'] });
  return r;
};

describe('link', () => {
  it.each([
    ['https://tokoku.com', 'https://tokoku.com'], [' http://tokoku.com/a?b=1#c ', 'http://tokoku.com/a?b=1#c'], ['HTTPS://TOKOKU.COM/A', 'HTTPS://TOKOKU.COM/A'],
    ['http://192.168.1.10:8080/menu', 'http://192.168.1.10:8080/menu'], ['https://tokoku.com/menu é', null], ['https://kopi.id/é', 'https://kopi.id/%C3%A9'],
  ])('%j', (s, u) => expect(bacaLink(s)).toMatchObject(u ? { jenis: 'link', url: u } : { jenis: 'galat' }));

  it.each([['tokoku.com', 'https://tokoku.com'], ['www.tokoku.com/menu?x=1', 'https://www.tokoku.com/menu?x=1'], ['tokoku.com:8080/a', 'https://tokoku.com:8080/a'], ['//tokoku.com', 'https://tokoku.com']])(
    'tanpa awalan ditawari https: %j', (s, u) => expect(bacaLink(s)).toEqual({ jenis: 'tanya', url: u }));

  it.each(['javascript:alert(1)', 'JavaScript://a.b/%0aalert(1)', 'data:text/html,x', 'ftp://tokoku.com', 'mailto:a@b.co', 'tel:0812', 'file:///etc/passwd', 'https:tokoku.com', 'https://', 'https://toko', 'halo', '1500', '1.500', 'https://a.id https://b.id', 'toko ku.com'])(
    'ditolak dengan contoh: %j', (s) => expect(bacaLink(s)).toMatchObject({ jenis: 'galat', pesan: expect.stringMatching(/\.$/), contoh: expect.stringContaining('https://') }));

  it('kosong', () => expect(bacaLink('  ')).toEqual({ jenis: 'kosong' }));
});

describe('WiFi', () => {
  const W: Wifi = { ssid: 'Kopi Kita', sandi: 'rahasia123', aman: 'WPA', sembunyi: false };
  it('susunan standar', () => {
    expect(isiWifi(W)).toEqual({ jenis: 'wifi', isi: 'WIFI:T:WPA;S:Kopi Kita;P:rahasia123;;' });
    expect(isiWifi({ ...W, sembunyi: true })).toEqual({ jenis: 'wifi', isi: 'WIFI:T:WPA;S:Kopi Kita;P:rahasia123;H:true;;' });
    expect(isiWifi({ ...W, aman: 'WEP', sandi: 'abcde' })).toEqual({ jenis: 'wifi', isi: 'WIFI:T:WEP;S:Kopi Kita;P:abcde;;' });
    expect(isiWifi({ ...W, aman: 'nopass' })).toEqual({ jenis: 'wifi', isi: 'WIFI:T:nopass;S:Kopi Kita;;' });
  });
  it('karakter \\ ; , : " diloloskan di nama dan sandi, yang lain tidak', () => {
    expect(isiWifi({ ...W, ssid: 'a\\b;c,d:e"f', sandi: '\\;,:"\'<>&' })).toEqual({ jenis: 'wifi', isi: 'WIFI:T:WPA;S:a\\\\b\\;c\\,d\\:e\\"f;P:\\\\\\;\\,\\:\\"\'<>&;;' });
  });
  it('spasi di tepi nama dan sandi dipertahankan', () => expect(isiWifi({ ...W, ssid: ' a ', sandi: ' 1234567 ' })).toMatchObject({ isi: 'WIFI:T:WPA;S: a ;P: 1234567 ;;' }));
  it('kosong dan galat', () => {
    expect(isiWifi({ ...W, ssid: '', sandi: '' })).toEqual({ jenis: 'kosong' });
    expect(isiWifi({ ...W, sandi: '' })).toEqual({ jenis: 'kosong' });
    expect(isiWifi({ ...W, ssid: '' })).toMatchObject({ jenis: 'galat', kolom: 'ssid' });
    expect(isiWifi({ ...W, ssid: '☕'.repeat(11) })).toMatchObject({ jenis: 'galat', kolom: 'ssid' }); // 33 byte
    expect(isiWifi({ ...W, sandi: '1234567' })).toMatchObject({ jenis: 'galat', kolom: 'sandi', pesan: expect.stringContaining('8') });
    expect(isiWifi({ ...W, sandi: 'a'.repeat(64) })).toMatchObject({ jenis: 'wifi' }); // kunci heksadesimal
    expect(isiWifi({ ...W, sandi: 'z'.repeat(64) })).toMatchObject({ jenis: 'galat', kolom: 'sandi' });
    expect(isiWifi({ ...W, aman: 'WEP', sandi: 'abcdef' })).toMatchObject({ jenis: 'galat', kolom: 'sandi' });
  });
});

describe('batas byte', () => {
  it('dihitung sebagai UTF-8, bukan karakter', () => {
    expect(['a', 'é', '☕', '👋', '👨‍👩‍👧'].map(byteUtf8)).toEqual([1, 2, 3, 4, 18]);
    expect(MAKS_BYTE).toEqual({ polos: 300, logo: 100 });
  });
  it.each([[false, 300], [true, 100]])('logo %s: tepat %i byte diterima, lebih satu ditolak dengan saran', (logo, m) => {
    for (const s of ['a'.repeat(m), '👋'.repeat(m / 4)]) {
      expect(periksaPanjang('teks', s, logo)).toBeNull();
      expect(periksaPanjang('teks', s + 'a', logo)).toMatchObject({ byte: m + 1, maks: m, saran: expect.stringMatching(/\.$/) });
      expect(() => buatQr(s + 'a', logo)).toThrow();
    }
  });
  it('saran menyebut hapus logo hanya bila itu menolong', () => {
    for (const j of ['link', 'teks', 'whatsapp', 'wifi'] as const) {
      expect(periksaPanjang(j, 'a'.repeat(200), true)!.saran).toMatch(/hapus logo/i);
      expect(periksaPanjang(j, 'a'.repeat(301), true)!.saran).not.toMatch(/hapus logo/i);
      expect(periksaPanjang(j, 'a'.repeat(301), false)!.saran).not.toMatch(/logo/i);
    }
  });
});

describe('matriks', () => {
  it.each([
    ['link', 'https://tokoku.com/menu?meja=1&x=é'], ['teks', 'Halo <b> & "kutip" \\ ; 👋🏽\nbaris 2'], ['WhatsApp', linkWa('6281234567890', 'Halo 👋\n*pesan* 1+1')],
    ['WiFi', 'WIFI:T:WPA;S:a\\\\b\\;c;P:\\"é☕;;'], ['emoji saja', '👋'], ['huruf besar dan angka', 'ABC 123'],
  ])('%s terbaca sama persis, koreksi M tanpa logo dan H dengan logo', async (_, isi) => {
    for (const [logo, ec] of [[false, 'M'], [true, 'H']] as const) {
      const r = await baca(buatQr(isi, logo));
      expect(r?.text).toBe(isi);
      expect(r.ecLevel).toBe(ec);
    }
  });
  it('isi terpanjang yang diizinkan terbaca', async () => {
    for (const [s, logo] of [['a'.repeat(300), false], ['👋'.repeat(75), false], ['a'.repeat(100), true], ['👋'.repeat(25), true]] as const) expect((await baca(buatQr(s, logo)))?.text).toBe(s);
  });
});

describe('warna', () => {
  it('rasio kontras WCAG', () => {
    expect(kontras('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(kontras('#ffffff', '#000000')).toBeCloseTo(21, 5);
    expect(kontras('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
  });
  it('minimal 4,5 dan harus gelap di atas terang', () => {
    expect(masalahWarna('#767676', '#ffffff')).toBeNull();
    expect(masalahWarna('#777777', '#ffffff')).toMatch(/kurang/);
    expect(masalahWarna('#ffffff', '#000000')).toMatch(/lebih gelap/);
    expect(masalahWarna('#000000', '#000000')).toBeTruthy();
    for (const x of ['red', '#fff', '', '#12345g', '"><script>']) expect(masalahWarna(x, '#ffffff'), x).toBeTruthy();
  });
  it('semua pasangan palet aman', () => {
    for (const [, g] of GELAP) for (const [, t] of TERANG) expect(masalahWarna(g, t), `${g} ${t}`).toBeNull();
  });
});

describe('logo', () => {
  const b = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));
  it('jenis dari isi file, bukan nama atau tipe', () => {
    expect(jenisLogo(b('\x89PNG\r\n\x1a\n0000'))).toBe('png');
    expect(jenisLogo(b('\xff\xd8\xff\xe0aaaaaaaa'))).toBe('jpg');
    expect(jenisLogo(b('RIFF\x01\x02\x03\x04WEBPVP8 '))).toBe('webp');
    for (const s of ['<svg xmlns="x">', '<?xml version="1.0"?><svg/>', 'GIF89a......', 'RIFF\x01\x02\x03\x04WAVE', '%PDF-1.7....', '', '\x89PN']) expect(jenisLogo(b(s)), s).toBeNull();
  });
  it('pesan galat: SVG, jenis lain, dan ukuran', () => {
    const png = b('\x89PNG\r\n\x1a\n0000');
    expect(MAKS_LOGO).toBe(5_000_000);
    expect(masalahLogo(png, 5_000_000)).toBeNull();
    expect(masalahLogo(png, 5_000_001)).toMatch(/5 MB/);
    expect(masalahLogo(b('\ufeff\n<!-- a --><svg'), 100)).toMatch(/SVG/);
    expect(masalahLogo(b('GIF89a......'), 100)).toMatch(/PNG, JPG, atau WebP/);
  });
});

describe('SVG', () => {
  const qr = buatQr('https://tokoku.com', false), W = qr.n + 8;
  const dasar = { qr, gelap: '#0f172a', latar: '#ffffff', ajakan: '' };
  const LOGO = { src: 'data:image/png;base64,iVBORw0KGgo=', w: 200, h: 100 };

  it('margin 4 modul, dan jalurnya persis sama dengan matriks', () => {
    expect(MARGIN).toBe(4);
    const { svg, w, h } = gambarQr(dasar);
    expect([w, h]).toEqual([W, W]);
    expect(svg).toContain(`viewBox="0 0 ${W} ${W}"`);
    const ada = Array.from({ length: qr.n }, () => Array<boolean>(qr.n).fill(false));
    for (const m of svg.matchAll(/M(\d+) (\d+)h(\d+)v1h-(\d+)z/g)) {
      expect(m[3]).toBe(m[4]);
      for (let i = 0; i < +m[3]; i++) ada[+m[2] - 4][+m[1] - 4 + i] = true;
    }
    expect(ada).toEqual(qr.modul);
  });
  it('ajakan berisi < > & " \' diloloskan', () => {
    const { svg, h } = gambarQr({ ...dasar, ajakan: '<b>"A" & \'B\'</b>' });
    const teks = [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]).join(' ');
    expect(teks).toBe('&lt;b&gt;&quot;A&quot; &amp; &#39;B&#39;&lt;/b&gt;');
    expect(svg).not.toMatch(/<b>|<script/);
    expect(h).toBeGreaterThan(W);
  });
  it('karakter yang dilarang XML dibuang, separuh emoji diganti', () => {
    const { svg } = gambarQr({ ...dasar, ajakan: 'a\u0000b\u001fc\ud83dd\uffff' });
    expect(svg).toMatch(/>abc\ufffdd<\/text>/);
  });
  it('ajakan terpanjang tetap di dalam gambar: maksimal 2 baris, tanpa kehilangan huruf', () => {
    expect(MAKS_AJAKAN).toBe(60);
    for (const s of ['Pindai untuk memesan', 'W'.repeat(60), 'Pindai kode ini untuk melihat menu, harga, dan promo hari ini', '👋'.repeat(60)]) {
      const { svg, h } = gambarQr({ ...dasar, ajakan: s });
      const T = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)" font-size="([\d.]+)"[^>]*>([^<]*)</g)];
      expect(T.length).toBeLessThanOrEqual(2);
      expect(T.map((t) => t[4]).join('').replace(/ /g, '')).toBe(s.replace(/ /g, ''));
      for (const t of T) {
        expect(+t[2] - +t[3]).toBeGreaterThanOrEqual(W - 1); // di bawah margin QR
        expect(+t[2] + +t[3] * 0.25).toBeLessThanOrEqual(h);
        expect([...t[4]].length * +t[3] * (s[0] === 'W' ? 0.94 : s[0] === '👋' ? 1.2 : 0.5)).toBeLessThanOrEqual(W);
      }
    }
  });
  it('ajakan pendek tetap satu baris', () => {
    expect(gambarQr({ ...dasar, ajakan: 'Pindai untuk memesan' }).svg.match(/<text /g)).toHaveLength(1);
  });
  it('logo: sisi maksimal 20% lebar QR, di tengah, rasio tetap', () => {
    const q = buatQr('https://tokoku.com', true), { svg, w } = gambarQr({ ...dasar, qr: q, logo: LOGO });
    const a = (t: string) => Object.fromEntries([...svg.match(new RegExp(`<${t} [^>]*data-logo[^>]*>`))![0].matchAll(/(?<= )(x|y|width|height)="([\d.]+)"/g)].map((m) => [m[1], +m[2]]));
    const alas = a('rect'), gbr = a('image');
    expect(alas.width).toBeLessThanOrEqual(q.n * 0.2);
    expect(alas.width).toBe(alas.height);
    expect(alas.x + alas.width / 2).toBeCloseTo(w / 2, 3);
    expect(gbr.width).toBeLessThan(alas.width);
    expect(gbr.width / gbr.height).toBeCloseTo(2, 2);
    expect(gbr.x + gbr.width / 2).toBeCloseTo(w / 2, 3);
    expect(gbr.y + gbr.height / 2).toBeCloseTo(w / 2, 3);
  });
  it('aturan keamanan tidak bisa dilewati lewat pemanggil', () => {
    expect(() => gambarQr({ ...dasar, gelap: '#999999' })).toThrow();
    expect(() => gambarQr({ ...dasar, gelap: '#ffffff', latar: '#000000' })).toThrow();
    expect(() => gambarQr({ ...dasar, logo: LOGO })).toThrow(/koreksi/i); // QR koreksi M
    expect(() => gambarQr({ ...dasar, qr: buatQr('a', true), logo: { ...LOGO, src: 'data:image/svg+xml,<svg onload="x">' } })).toThrow();
  });
});
