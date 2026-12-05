import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { publishSpritePack } from './publish-animation-pack.mjs';

const root = await realpath(fileURLToPath(new URL('..', import.meta.url)));
const destination = join(root, 'assets', 'vfx');
const evidence = join(root, '.evidence', 'vfx');
const pngPrefix = 'data:image/png;base64,';

const json = (path, value) => writeFile(path, `${JSON.stringify(value, null, 2)}\n`);
function checkedId(id) {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`Invalid VFX asset ID ${id}`);
  return id;
}

async function writeStudy(page, path, id, index) {
  const study = await page.evaluate((id) => window.vfxExport.study(id), id);
  const directory = join(path, 'studies', checkedId(study.id));
  let pages = 0;
  for (const variant of study.variants) {
    const folder = join(directory, checkedId(variant.id));
    await mkdir(folder, { recursive: true });
    const clip = await page.evaluate(({ id, variant }) => window.vfxExport.prepare(id, variant), { id, variant: variant.id });
    for (const atlas of clip.pages) {
      const image = await page.evaluate((first) => window.vfxExport.png(first), atlas.firstSample);
      if (!image.startsWith(pngPrefix)) throw new Error(`PNG export failed for ${id}/${variant.id}`);
      const bytes = Buffer.from(image.slice(pngPrefix.length), 'base64');
      if (bytes.readUInt32BE(16) !== index.cellSize * clip.columns.length || bytes.readUInt32BE(20) !== index.cellSize * atlas.rows) {
        throw new Error(`Unexpected PNG dimensions for ${id}/${variant.id}/${atlas.file}`);
      }
      await writeFile(join(folder, atlas.file), bytes);
      pages++;
    }
    await json(join(folder, 'clip.json'), clip);
  }
  await json(join(directory, 'index.json'), study);
  return { pages, variants: study.variants.length };
}

async function writePack(path) {
  const server = await createServer({ root, server: { host: '127.0.0.1', port: 0, watch: null }, clearScreen: false });
  let browser;
  try {
    await server.listen();
    const address = server.httpServer?.address();
    if (!address || typeof address === 'string') throw new Error('Could not start the VFX export server');
    browser = await chromium.launch({ channel: process.env.MUKAEB_TEST_BROWSER ?? 'chrome' });
    const page = await browser.newPage();
    const origin = `http://127.0.0.1:${address.port}/__vfx-export__`;
    await page.route(origin, (route) => route.fulfill({
      contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><title>Mukaeb VFX export</title>',
    }));
    await page.goto(origin);
    const index = await page.evaluate(async () => {
      const { createVfxExportSession, vfxExportIndex } = await import('/src/vfx/exportBrowser.ts');
      window.vfxExport = createVfxExportSession();
      return vfxExportIndex;
    });
    let pages = 0, variants = 0;
    for (const group of index.groups) {
      for (const id of group.studies) {
        const result = await writeStudy(page, path, id, index);
        pages += result.pages;
        variants += result.variants;
      }
      process.stdout.write(`Validated ${group.studies.length} ${group.label.toLowerCase()} studies\n`);
    }
    await json(join(path, 'index.json'), index);
    await page.evaluate(() => window.vfxExport.destroy());
    process.stdout.write(`Validated ${variants} VFX outcomes across ${pages} sprite pages\n`);
  } finally {
    await browser?.close();
    await server.close();
  }
}

await mkdir(evidence, { recursive: true });
if (await realpath(evidence) !== evidence) throw new Error('VFX staging must stay in this checkout');
const stage = await mkdtemp(join(evidence, 'export-'));
if (dirname(await realpath(stage)) !== evidence) throw new Error('VFX staging must stay in the feature evidence directory');
const next = join(stage, 'next');
let keepRecovery = false;
try {
  await mkdir(next);
  await writePack(next);
  try {
    await mkdir(join(root, 'assets'), { recursive: true });
    await publishSpritePack(next, destination, join(stage, 'previous'), ['studies']);
  } catch (error) {
    keepRecovery = true;
    process.stderr.write(`Validated VFX pack retained in ${next}\n`);
    throw error;
  }
  process.stdout.write(`VFX pack written to ${destination}\n`);
} finally {
  if (!keepRecovery) await rm(stage, { recursive: true, force: true });
}
