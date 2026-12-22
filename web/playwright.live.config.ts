import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/* Uji E2E yang sama terhadap situs yang sudah terbit, tanpa server lokal.
   Pemakaian: E2E_URL=https://hansxiu4.github.io NEXT_PUBLIC_BASE_PATH=/praktisin npx playwright test -c playwright.live.config.ts */
const url = process.env.E2E_URL;
if (!url) throw new Error('Isi E2E_URL, mis. https://hansxiu4.github.io');

export default defineConfig({ ...base, webServer: undefined, workers: 2, use: { ...base.use, baseURL: url } });
