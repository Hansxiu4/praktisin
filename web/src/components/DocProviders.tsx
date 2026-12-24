/* Kebutuhan halaman dokumen: unduhan, peringatan keluar editor, dan pemberitahuan draf. Dipasang di layout (site)
   dan buat, bukan di layout akar, agar /tools/ tidak memuat registry, mesin, dan store dokumen. */
import { DownloadProvider } from './DownloadProvider';
import { DraftNotices } from './DraftNotices';
import { LeaveGuard } from './LeaveGuard';

export function DocProviders({ children }: { children: React.ReactNode }) {
  return (
    <DownloadProvider>
      <LeaveGuard />
      <DraftNotices />
      {children}
    </DownloadProvider>
  );
}
