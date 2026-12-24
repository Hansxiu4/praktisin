/* Bagikan berkas lewat menu berbagi perangkat (navigator.share). Tidak terikat dokumen. */

/** Perangkat bisa membagikan berkas ini lewat menu berbagi (mis. ke WhatsApp). */
export const canShareFiles = (files: File[]) => {
  try {
    return typeof navigator !== 'undefined' && !!navigator.canShare && !!navigator.share && navigator.canShare({ files });
  } catch {
    return false;
  }
};

export type ShareResult = 'ok' | 'cancel' | 'gesture' | 'fail';
export const shareFiles = async (files: File[], title: string): Promise<ShareResult> => {
  if (!canShareFiles(files)) return 'fail';
  try {
    await navigator.share({ files, title });
    return 'ok';
  } catch (e) {
    const n = (e as Error)?.name;
    if (n === 'AbortError') return 'cancel';
    /* pembuatan berkas terlalu lama sehingga izin gestur habis: minta ketuk sekali lagi */
    if (n === 'NotAllowedError') return 'gesture';
    return 'fail';
  }
};
