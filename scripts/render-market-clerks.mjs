import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const target = new URL('../assets/market/clerks/', import.meta.url);
await mkdir(target, { recursive: true });
const browser = await chromium.launch({ channel: process.env.MUKAEB_TEST_BROWSER ?? 'chrome' });
try {
  const page = await browser.newPage();
  await page.goto(process.env.MUKAEB_TEST_ORIGIN ?? 'http://localhost:5173');
  const count = await page.evaluate(async () => {
    const { clerkLooks } = await import('/src/integration-lab/clerkLooks.ts');
    return Math.ceil(clerkLooks.length / 6);
  });
  for (let index = 0; index < count; index++) {
    const image = await page.evaluate(async (index) => {
      const { clerkLooks, clerkSheetSize } = await import('/src/integration-lab/clerkLooks.ts');
      const { bakeTradeGuides } = await import('/src/playground/renderers/spriteAtlas.ts');
      const looks = clerkLooks.slice(index * 6, index * 6 + 6);
      const sheets = bakeTradeGuides(looks);
      const canvas = document.createElement('canvas');
      const { width, height } = clerkSheetSize;
      canvas.width = width * 2;
      canvas.height = height * 3;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      try {
        looks.forEach(({ role, variant }, i) => {
          const source = sheets.texture(role, 0, 0, variant).source.resource;
          if (source.width !== width || source.height !== height) throw Error('Clerk atlas dimensions changed.');
          ctx.drawImage(source, i % 2 * width, Math.floor(i / 2) * height);
        });
        return canvas.toDataURL('image/webp', .94);
      } finally { sheets.destroy(); }
    }, index);
    const prefix = 'data:image/webp;base64,';
    if (!image.startsWith(prefix)) throw Error('WebP export unavailable.');
    await writeFile(new URL('clerks-' + index + '.webp', target), Buffer.from(image.slice(prefix.length), 'base64'));
  }
} finally { await browser.close(); }
