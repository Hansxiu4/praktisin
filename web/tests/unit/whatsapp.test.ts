/* Link WhatsApp: tabel nomor, encoding pesan, dan pratinjau. */
import { describe, expect, it } from 'vitest';
import { CONTOH_PESAN, hurufPesan, linkWa, MAKS_PESAN, potongTebal } from '@/lib/tools/whatsapp/link';
import { bacaNomor, tampilNomor } from '@/lib/tools/whatsapp/nomor';

const N = '6281234567890';

describe('bacaNomor', () => {
  it.each([
    ['081234567890', N], ['+6281234567890', N], ['6281234567890', N], ['62081234567890', N], ['+62081234567890', N], ['+62 (0) 812-3456-7890', N],
    ['0812 3456 7890', N], ['0812-3456-7890', N], ['0812.3456.7890', N], ['(0812) 3456 7890', N], ['+62 812–3456—7890', N],
    ['\u00a00812\u20093456\u20117890\n', N], ['\u202a+62 812-3456-7890\u202c', N],
    ['0211234567', '62211234567'],
    ['+65 9123 4567', '6591234567'], ['+1 (415) 555-2671', '14155552671'], ['+60 12-345 6789', '60123456789'],
    ['+12345678', '12345678'], ['+123456789012345', '123456789012345'],
  ])('%j menjadi %s', (s, n) => expect(bacaNomor(s)).toEqual({ jenis: 'nomor', nomor: n }));

  it.each(['', '   ', '\n'])('kosong: %j', (s) => expect(bacaNomor(s)).toEqual({ jenis: 'kosong' }));

  it.each([['81234567890'], ['812-3456-7890'], ['062 812 3456 7890']])('ditanya, tidak ditebak: %j', (s) =>
    expect(bacaNomor(s)).toEqual({ jenis: 'tanya', nomor: N }));

  it.each([
    ['0812abc4567', 'angka saja'], ['nomor saya', 'angka saja'], ['0812*345678', 'angka saja'], ['٠٨١٢٣٤٥٦٧٨٩٠', 'angka saja'],
    ['081234567890 / 081298765432', 'satu nomor'], ['081234567890, 081298765432', 'satu nomor'], ['081234567890\n081298765432', 'satu nomor'],
    ['081234567890 081298765432', 'satu nomor'], ['+6281234567890 +6281298765432', 'satu nomor'], ['081234567890 atau 081298765432', 'satu nomor'],
    ['0812', 'terlalu pendek'], ['+62812', 'terlalu pendek'], ['81234', 'terlalu pendek'], ['+1234567', 'terlalu pendek'], ['0', 'terlalu pendek'], ['+', 'terlalu pendek'],
    ['0812345678901234', 'terlalu panjang'], ['+1234567890123456', 'terlalu panjang'],
    ['006281234567890', '00'], ['+081234567890', 'kode negara'], ['14155552671', 'kode negara'], ['0812+34567890', 'Tanda +'],
  ])('ditolak dengan contoh yang benar: %j', (s, m) => {
    const r = bacaNomor(s);
    expect(r).toMatchObject({ jenis: 'galat', pesan: expect.stringContaining(m) });
    const contoh = (r as { contoh: string }).contoh;
    expect(contoh).toMatch(/^Contoh: /);
    expect(bacaNomor(contoh.replace('Contoh: ', '').replace(/\.$/, '')).jenis).toBe('nomor');
  });

  it('tampilan nomor mudah dicocokkan', () => {
    expect(tampilNomor(N)).toBe('+62 812-3456-7890');
    expect(tampilNomor('6281234567')).toBe('+62 812-3456-7');
    expect(tampilNomor('14155552671')).toBe('+14155552671');
  });
});

describe('linkWa', () => {
  it('tanpa pesan atau pesan hanya spasi: tanpa ?text', () => {
    expect(linkWa(N, '')).toBe(`https://wa.me/${N}`);
    expect(linkWa(N, ' \n ')).toBe(`https://wa.me/${N}`);
  });
  it.each(['Halo kak', 'a&b=c#d?e+f%20', 'baris 1\nbaris 2', '👋🏽 *tebal* 👨‍👩‍👧', '"<b>\' é', 'https://a.id/?x=1&y=2'])('pesan utuh setelah dibaca lagi: %j', (p) => {
    const u = linkWa(N, p);
    expect(u).toMatch(/^https:\/\/wa\.me\/6281234567890\?text=[\x21-\x7e]+$/);
    expect(new URL(u).searchParams.get('text')).toBe(p);
    expect([...new URL(u).searchParams.keys()]).toEqual(['text']);
    expect(new URL(u).hash).toBe('');
  });
  it('spasi %20 dan baris baru %0A; separuh emoji tidak membuat galat', () => {
    expect(linkWa(N, 'a b\nc')).toBe(`https://wa.me/${N}?text=a%20b%0Ac`);
    expect(linkWa(N, 'a\ud83d')).toBe(`https://wa.me/${N}?text=a%EF%BF%BD`);
  });
});

describe('pesan', () => {
  it('huruf dihitung per karakter, emoji satu', () => {
    expect(MAKS_PESAN).toBe(1000);
    expect(hurufPesan('halo')).toBe(4);
    expect(hurufPesan('👋👋')).toBe(2);
  });
  it('*tebal* mengikuti aturan WhatsApp', () => {
    const t = (s: string) => potongTebal(s).map((x) => (x.tebal ? `[${x.teks}]` : x.teks)).join('');
    expect(t('a *b c* d')).toBe('a [b c] d');
    expect(t('*x*\n*y*')).toBe('[x]\n[y]');
    expect(t('(*x*), *y*!')).toBe('([x]), [y]!');
    for (const s of ['2*3*4', '* a *', '*a', '**', '*a\nb*', 'a * b', '<b>x</b>']) expect(t(s), s).toBe(s);
  });
  it('contoh pesan: tanya produk, pesan barang, konfirmasi pembayaran', () => {
    expect(CONTOH_PESAN.map((c) => c.nama)).toEqual(['Tanya produk', 'Pesan barang', 'Konfirmasi pembayaran']);
    for (const c of CONTOH_PESAN) expect(new TextEncoder().encode(linkWa(N, c.pesan)).length, `${c.nama} muat di QR`).toBeLessThanOrEqual(300);
  });
});
