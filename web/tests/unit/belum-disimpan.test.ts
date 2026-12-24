/* Penanda "ada isian belum disimpan" yang dipakai peringatan tutup tab di semua halaman (termasuk /tools/),
   tanpa mengimpor store dokumen dari halaman itu. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { hasUnsaved } from '@/lib/unsaved';

const src = (f: string) => readFileSync(path.resolve(import.meta.dirname, '../../src', f), 'utf8');

describe('isian belum disimpan', () => {
  it('tanpa store dokumen: tidak ada yang belum disimpan; setelah store dimuat: mengikuti isinya', async () => {
    expect(hasUnsaved()).toBe(false);
    const { edit, getState, setState } = await import('@/lib/store');
    expect(hasUnsaved()).toBe(false);
    edit('invoice', { data: { ...getState('invoice').data, no: 'INV-1' } });
    expect(hasUnsaved()).toBe(true);
    setState('invoice', { ...getState('invoice'), dirty: false });
    expect(hasUnsaved()).toBe(false);
  });

  it('layout akar tidak mengimpor bagian dokumen; keduanya dipasang di (site) dan buat', () => {
    const root = src('app/layout.tsx');
    for (const x of ['DownloadProvider', 'LeaveGuard', 'DraftNotices', 'DocProviders', 'lib/store', 'lib/documents'])
      expect(root, x).not.toContain(x);
    expect(root).toContain('<UnloadGuard />');
    for (const f of ['app/(site)/layout.tsx', 'app/buat/layout.tsx']) expect(src(f), f).toContain('<DocProviders>');
  });

  it('penjaga tutup tab dan penandanya tidak menarik kode dokumen', () => {
    for (const f of ['lib/unsaved.ts', 'components/UnloadGuard.tsx'])
      expect(src(f), f).not.toMatch(/from '[^']*(store|registry|engine|documents|drafts)[^']*'/);
  });
});
