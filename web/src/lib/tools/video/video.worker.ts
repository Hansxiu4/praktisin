/* Worker tool video: satu perintah, dibalas dengan progres, hasil, atau galat. */
import { GalatFile } from '../gambar/jenis';
import { kerjakan, type PerintahVideo } from './proses';

self.onmessage = async (e: MessageEvent<PerintahVideo>) => {
  try {
    self.postMessage({ hasil: await kerjakan(e.data, (p, ulang) => self.postMessage({ maju: [p, ulang] })) });
  } catch (x) {
    self.postMessage({ galat: x instanceof GalatFile ? x.message : '' });
  }
};
self.postMessage('siap');
