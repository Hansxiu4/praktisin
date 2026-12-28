/* Tool video: hitungan laju dan target, waktu, batas, dan daftar tool. */
import { describe, expect, it } from 'vitest';
import { BATAS_HP, BATAS_VIDEO, terlaluBesar, terlaluPanjang } from '@/lib/tools/video/batas';
import { bacaTargetMb, lajuMutu, lajuTarget, lajuTerendah, perkiraan, sisiBisa, targetTerkecil, ukuranHasil, type Sumber } from '@/lib/tools/video/mutu';
import { TOOLS } from '@/lib/tools/registry';
import { bacaWaktu, kunciSebelum, sebutLama, tulisWaktu } from '@/lib/tools/video/waktu';

const hd: Sumber = { w: 1920, h: 1080, fps: 30, detik: 60, laju: 16e6, suara: 128e3 };

describe('laju dan target', () => {
  it('tinggi, seimbang, dan kecil berurutan, dan tidak pernah melebihi aslinya', () => {
    const L = (['tinggi', 'seimbang', 'kecil'] as const).map((m) => lajuMutu(hd, m));
    expect(L).toEqual([10e6, 5e6, 2.25e6]);
    expect(lajuMutu({ ...hd, laju: 1e6 }, 'tinggi')).toBe(1e6);
    expect(lajuMutu({ ...hd, w: 3840, h: 2160, laju: 1e8 }, 'seimbang')).toBeGreaterThan(2 * L[1]);
    expect(lajuMutu({ ...hd, w: 3840, h: 2160, laju: 1e8 }, 'seimbang')).toBeLessThan(4 * L[1]);
  });

  it('target: laju yang dipilih selalu diperkirakan muat, dan saran terkecil lolos pemeriksaan yang sama', () => {
    for (const s of [hd, { ...hd, w: 3840, h: 2160, fps: 60 }, { ...hd, detik: 1, suara: 0 }, { ...hd, detik: 600 }, { ...hd, w: 320, h: 180, laju: 3e5 }]) {
      const t = targetTerkecil(s) * 1e6;
      expect(lajuTarget(s, t)).toBeGreaterThanOrEqual(Math.floor(lajuTerendah(s)));
      expect(perkiraan(s, lajuTarget(s, t))).toBeLessThanOrEqual(t);
    }
    expect(lajuTarget(hd, 1e6)).toBeLessThan(lajuTerendah(hd));
    expect(lajuTarget({ ...hd, detik: 600 }, 5e6)).toBeLessThan(0);
  });

  it('isian target MB', () => {
    for (const [s, n] of [['10', 10e6], [' 16 MB ', 16e6], ['2,5', 2.5e6], ['2.5', 2.5e6], ['1000', 1e9]] as const) expect(bacaTargetMb(s), s).toBe(n);
    for (const s of ['', '0', '0,5', '1001', '-3', 'abc', '1.000.000', '10 KB', '1e3']) expect(bacaTargetMb(s), s).toBeNull();
  });

  it('resolusi tetap bila tidak dipilih; sisi ganjil dibulatkan; pilihan hanya yang lebih kecil', () => {
    expect(ukuranHasil(1080, 1920)).toEqual([1080, 1920]);
    expect(ukuranHasil(321, 181)).toEqual([322, 182]);
    expect(ukuranHasil(3840, 2160, 1080)).toEqual([1920, 1080]);
    expect(ukuranHasil(2160, 3840, 720)).toEqual([720, 1280]);
    expect(ukuranHasil(640, 360, 720)).toEqual([640, 360]);
    expect(sisiBisa(1920, 1080)).toEqual([720, 480]);
    expect(sisiBisa(480, 360)).toEqual([]);
  });
});

describe('waktu', () => {
  it('menulis dan membaca kembali', () => {
    for (const [d, s] of [[0, '0:00,0'], [62.54, '1:02,5'], [59.96, '1:00,0'], [3723.4, '1:02:03,4']] as const) expect(tulisWaktu(d)).toBe(s);
    for (const [s, d] of [['1:02,5', 62.5], ['1:02.25', 62.25], ['62,5', 62.5], ['1:02:03', 3723], ['7', 7]] as const) expect(bacaWaktu(s), s).toBe(d);
    for (const s of ['', '1:60', '1:2:3:4', 'abc', '-1', '1:075', '1:70:00']) expect(bacaWaktu(s), s).toBeNull();
    expect([3, 23, 80, 200].map(sebutLama)).toEqual(['beberapa detik', 'sekitar 25 detik', 'sekitar 1 menit', 'sekitar 3 menit']);
  });

  it('frame kunci terdekat selalu pada atau sebelum pilihan', () => {
    const K = [0, 2, 4.0333, 6];
    expect([0, 1.9, 2, 4.0333, 5, 99].map((d) => kunciSebelum(K, d))).toEqual([0, 0, 2, 4.0333, 4.0333, 6]);
    expect(kunciSebelum([], 3)).toBe(0);
  });
});

it('batas komputer sama dengan di registry', () => {
  const L = TOOLS.filter((t) => t.group === 'video');
  expect(L.map((t) => t.id)).toEqual(['kompresvideo', 'potongvideo', 'ambilaudio']);
  for (const t of L) expect(t.accept).toEqual({ kinds: ['mp4', 'mov', 'webm'], maxFiles: 1, maxFileBytes: BATAS_VIDEO.file, maxTotalBytes: BATAS_VIDEO.file });
});

it('batas lebih ketat di HP, dan pesannya menyebut angkanya', () => {
  for (const k of ['file', 'detik', 'wav'] as const) expect(BATAS_HP[k]).toBeLessThan(BATAS_VIDEO[k]);
  expect(terlaluBesar(BATAS_VIDEO.file, BATAS_VIDEO)).toBe('');
  expect(terlaluBesar(BATAS_VIDEO.file + 1, BATAS_VIDEO)).toContain('1 GB');
  expect(terlaluBesar(BATAS_HP.file + 1, BATAS_HP)).toMatch(/500 MB di HP/);
  expect(terlaluPanjang(601, 600, BATAS_VIDEO, 'Potong dulu.')).toBe('Maksimal 10 menit sekali proses. Potong dulu.');
  expect(terlaluPanjang(600.2, 600, BATAS_VIDEO, '')).toBe('');
});
