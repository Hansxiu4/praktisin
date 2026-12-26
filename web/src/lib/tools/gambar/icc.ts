/* Pemeriksaan ringan profil warna ICC: ruang warnanya, dan apakah lebih lebar dari sRGB. */
import { latin } from './jenis';

/** 'RGB', 'GRAY', atau 'CMYK'; null bila profilnya tidak sah. */
export const ruangIcc = (b: Uint8Array): 'RGB' | 'GRAY' | 'CMYK' | null => {
  if (b.length < 132 || latin(b, 36, 40) !== 'acsp') return null;
  const r = latin(b, 16, 20).trim();
  return r === 'RGB' || r === 'GRAY' || r === 'CMYK' ? r : null;
};

/** Warna primer sRGB (D50): rXYZ, gXYZ, bXYZ. */
const SRGB: Record<string, number[]> = { rXYZ: [0.4361, 0.2225, 0.0139], gXYZ: [0.3851, 0.7169, 0.0971], bXYZ: [0.1431, 0.0606, 0.7141] };

const P3: typeof SRGB = { rXYZ: [0.5151, 0.2412, -0.0011], gXYZ: [0.292, 0.6922, 0.0419], bXYZ: [0.1571, 0.0666, 0.7841] };

/** Warna primernya berbeda dari `primer`. */
const beda = (b: Uint8Array, primer: typeof SRGB): boolean => {
  if (ruangIcc(b) !== 'RGB') return false;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  for (let i = 0, n = Math.min(v.getUint32(128), 100); i < n && 144 + i * 12 <= b.length; i++) {
    const acuan = primer[latin(b, 132 + i * 12, 136 + i * 12)], p = v.getUint32(136 + i * 12);
    if (acuan && p + 20 <= b.length && acuan.some((a, j) => Math.abs(v.getInt32(p + 8 + j * 4) / 65536 - a) > 0.02)) return true;
  }
  return false;
};

/** Warnanya berbeda dari sRGB; praktis selalu berarti lebih luas. */
export const lebar = (b: Uint8Array): boolean => beda(b, SRGB);
export const adalahP3 = (b: Uint8Array): boolean => ruangIcc(b) === 'RGB' && !beda(b, P3);
