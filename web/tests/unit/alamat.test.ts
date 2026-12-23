/* Alamat situs (NEXT_PUBLIC_SITE_URL) wajib benar saat build di CI; build lokal tetap boleh tanpa variabel itu. */
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from 'next/constants';
import { afterEach, describe, expect, test, vi } from 'vitest';
import config from '../../next.config';

/** Muat next.config seperti `next build` dengan variabel lingkungan tertentu. */
const load = (env: { CI?: string; NEXT_PUBLIC_SITE_URL?: string }, phase: string = PHASE_PRODUCTION_BUILD) => {
  vi.stubEnv('CI', env.CI);
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', env.NEXT_PUBLIC_SITE_URL);
  return config(phase);
};
afterEach(() => vi.unstubAllEnvs());

describe('build di CI', () => {
  test.each([
    ['tidak ada', undefined, /NEXT_PUBLIC_SITE_URL wajib diisi/],
    ['kosong', '', /NEXT_PUBLIC_SITE_URL wajib diisi/],
    ['hanya spasi', '  ', /NEXT_PUBLIC_SITE_URL wajib diisi/],
    ['bukan URL', 'hansxiu4.github.io/praktisin', /bukan alamat yang sah/],
    ['http', 'http://hansxiu4.github.io/praktisin', /harus memakai https/],
    ['localhost', 'http://localhost:3000', /tidak boleh memuat localhost/],
    ['localhost dengan https', 'https://localhost:3000', /tidak boleh memuat localhost/],
    ['LOCALHOST huruf besar', 'https://LOCALHOST/praktisin', /tidak boleh memuat localhost/],
  ])('gagal bila alamat %s', (_, url, msg) => {
    expect(() => load({ CI: 'true', NEXT_PUBLIC_SITE_URL: url })).toThrow(msg);
  });

  test('berjalan dengan alamat https', () => {
    expect(load({ CI: 'true', NEXT_PUBLIC_SITE_URL: 'https://hansxiu4.github.io/praktisin' }).output).toBe('export');
  });
});

describe('di luar build CI', () => {
  test.each([[undefined], [''], ['false']])('build lokal (CI=%s) berjalan tanpa alamat', (CI) => {
    expect(load({ CI }).output).toBe('export');
  });

  test('server pengembangan tidak diperiksa walau CI diisi', () => {
    expect(load({ CI: 'true' }, PHASE_DEVELOPMENT_SERVER).output).toBe('export');
  });
});
