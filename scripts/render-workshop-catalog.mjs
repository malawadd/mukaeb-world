// Run against the dev server after changing the order or silhouettes in the preview library.
import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

const browser = await chromium.launch({ channel: process.env.MUKAEB_TEST_BROWSER ?? 'chrome' });
try {
  const page = await browser.newPage();
  page.on('console', entry => {
    if (entry.type() === 'error') console.error(entry.text());
  });
  await page.goto(process.env.MUKAEB_TEST_ORIGIN ?? 'http://localhost:5173/');
  const image = await page.evaluate(async () => {
    const { renderCatalog } = await import('/scripts/workshop-catalog.ts');
    return renderCatalog();
  });
  const prefix = 'data:image/webp;base64,';
  if (!image.startsWith(prefix)) throw new Error('The browser could not render WebP thumbnails.');
  await writeFile(new URL('../src/workshop/catalog.webp', import.meta.url), Buffer.from(image.slice(prefix.length), 'base64'));
} finally {
  await browser.close();
}
