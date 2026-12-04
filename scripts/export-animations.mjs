import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { publishSpritePack } from './publish-animation-pack.mjs';

const root = await realpath(fileURLToPath(new URL('..', import.meta.url)));
const pack = join(root, 'assets', 'mukaeb-animations');
const destination = join(pack, 'sprites');
const prefix = 'data:image/png;base64,';
const verifyTraveler = process.argv.includes('--verify-traveler');
const browserChannel = process.env.MUKAEB_TEST_BROWSER ?? 'chrome';

const writeJson = (path, value) => writeFile(path, `${JSON.stringify(value, null, 2)}\n`);

async function writeEntry(page, folder, entry, type, index, verifyOnly) {
  if (!/^[a-z0-9-]+$/.test(entry.id)) throw new Error(`Invalid animation ID ${entry.id}`);
  const target = join(folder, entry.id);
  if (!verifyOnly) await mkdir(target, { recursive: true });
  for (const atlas of entry.pages) {
    const data = await page.evaluate(
      ({ type, id, first, verifyOnly }) => window.animationExport[type](id, first, !verifyOnly),
      { type, id: entry.id, first: atlas.firstSample, verifyOnly },
    );
    if (verifyOnly) continue;
    if (!data?.startsWith(prefix)) throw new Error(`No PNG returned for ${entry.id}/${atlas.file}`);
    const bytes = Buffer.from(data.slice(prefix.length), 'base64');
    if (bytes.readUInt32BE(16) !== index.cellSize * index.columns.length || bytes.readUInt32BE(20) !== index.cellSize * atlas.rows) {
      throw new Error(`Unexpected PNG dimensions for ${entry.id}/${atlas.file}`);
    }
    await writeFile(join(target, atlas.file), bytes);
  }
  if (!verifyOnly) await writeJson(join(target, 'clip.json'), entry);
}

async function writePack(target) {
  const server = await createServer({ root, server: { host: '127.0.0.1', port: 0, watch: null }, clearScreen: false });
  let browser;
  try {
    await server.listen();
    const address = server.httpServer?.address();
    if (!address || typeof address === 'string') throw new Error('Could not start animation export server');
    browser = await chromium.launch({
      channel: browserChannel,
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });
    const page = await browser.newPage();
    const origin = `http://127.0.0.1:${address.port}`;
    await page.route(`${origin}/__animation-export__`, (route) => route.fulfill({
      contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><title>Mukaeb animation export</title>',
    }));
    await page.goto(`${origin}/__animation-export__`);
    const spec = await page.evaluate(async (verifyTraveler) => {
      const [{ createExportSession, exportSpec }, { defaultAppearance }] = await Promise.all([
        import('/src/character/animations/exportBrowser.ts'), import('/src/character/appearance.ts'),
      ]);
      window.animationExport = createExportSession(verifyTraveler
        ? { ...defaultAppearance, outfitId: 'traveler', paletteId: 'indigo', markingId: 'scar' }
        : defaultAppearance);
      return exportSpec;
    }, verifyTraveler);

    for (const [index, actor] of spec.actors.entries()) {
      await writeEntry(page, join(target, 'actors'), actor, 'actor', spec.index, verifyTraveler);
      if ((index + 1) % 10 === 0 || index + 1 === spec.actors.length) {
        process.stdout.write(`Validated ${index + 1}/${spec.actors.length} character animations\n`);
      }
    }
    for (const effect of spec.effects) await writeEntry(page, join(target, 'effects'), effect, 'effect', spec.index, verifyTraveler);
    process.stdout.write(`Validated ${spec.effects.length} spell effects\n`);
    if (!verifyTraveler) await writeJson(join(target, 'index.json'), spec.index);
    await page.evaluate(() => window.animationExport.destroy());
  } finally {
    await browser?.close();
    await server.close();
  }
}

if (verifyTraveler) {
  await writePack(destination);
} else {
  await mkdir(pack, { recursive: true });
  if (await realpath(pack) !== pack) throw new Error('Animation exports must stay inside this checkout');
  const stage = await mkdtemp(join(pack, 'animation-export-'));
  if (dirname(await realpath(stage)) !== pack) throw new Error('Temporary animation export is outside its pack directory');
  const target = join(stage, 'next'), previous = join(stage, 'previous');
  let keepRecovery = false;
  try {
    await mkdir(target);
    await writePack(target);
    try {
      await publishSpritePack(target, destination, previous);
    } catch (error) {
      keepRecovery = true;
      process.stderr.write(`Validated sprite export retained in ${target}\n`);
      throw error;
    }
    process.stdout.write(`Sprite pack written to ${destination}\n`);
  } finally {
    if (!keepRecovery) await rm(stage, { recursive: true, force: true });
  }
}
