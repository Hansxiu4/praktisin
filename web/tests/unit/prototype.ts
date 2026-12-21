/* Memuat mesin prototipe (js/*.js di folder induk) di sandbox Node untuk uji kesetaraan. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

export const ROOT = path.resolve(__dirname, '../../..');

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Proto = any;

let cached: Proto | null = null;
export const loadPrototype = (): Proto => {
  if (cached) return cached;
  const ctx = vm.createContext({ console, atob });
  ctx.window = ctx;
  for (const f of ['fonts-data.js', 'engine.js', 'docs.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, { filename: f });
  cached = ctx.P as Proto;
  return cached;
};
