/* Worker tool gambar: menerima satu perintah demi satu dan membalas dengan progres, hasil, atau galat. */
import { GalatFile } from './jenis';
import { kerjakan, type Perintah } from './proses';

let antre: Promise<void> = Promise.resolve();
self.onmessage = (e: MessageEvent<{ id: number; p: Perintah }>) => {
  const { id, p } = e.data;
  antre = antre.then(async () => {
    try {
      self.postMessage({ id, hasil: await kerjakan(p, (...maju) => self.postMessage({ id, maju })) });
    } catch (x) {
      self.postMessage({ id, ...(x instanceof GalatFile ? { galat: x.message, pindah: x.pindah } : { galat: '' }) });
    }
  });
};
self.postMessage('siap');
