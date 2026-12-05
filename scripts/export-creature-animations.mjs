import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { publishSpritePack } from './publish-animation-pack.mjs';

const root = await realpath(fileURLToPath(new URL('..', import.meta.url)));
const pack = join(root, 'assets', 'windscar', 'fieldwork', 'creature-animations');
const destination = join(pack, 'sprites');
const prefix = 'data:image/png;base64,';
const browserChannel = process.env.MUKAEB_TEST_BROWSER ?? 'chrome';

function json(path, value) {
  return writeFile(path, `${JSON.stringify(value, null, 2)}\n`);
}

function encounterJson({ tracks, ...scene }) {
  const header = JSON.stringify(scene, null, 2).slice(0, -2);
  const actors = tracks.map(({ id, species, path, actions }) => [
    '    {',
    `      "id": ${JSON.stringify(id)},`,
    `      "species": ${JSON.stringify(species)},`,
    '      "path": [',
    path.map((point) => `        ${JSON.stringify(point)}`).join(',\n'),
    '      ],',
    '      "actions": [',
    actions.map((action) => `        ${JSON.stringify(action)}`).join(',\n'),
    '      ]',
    '    }',
  ].join('\n')).join(',\n');
  return `${header},\n  "tracks": [\n${actors}\n  ]\n}\n`;
}

function checkedId(id) {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`Invalid creature asset ID ${id}`);
  return id;
}

async function writeClip(page, base, species, clip, layout) {
  const target = join(base, checkedId(clip.id));
  await mkdir(target, { recursive: true });
  for (const atlas of clip.pages) {
    const image = await page.evaluate(({ speciesId, clipId, first }) => (
      window.creatureExport.png(speciesId, clipId, first)
    ), { speciesId: species.id, clipId: clip.id, first: atlas.firstSample });
    if (!image.startsWith(prefix)) throw new Error(`No PNG returned for ${species.id}/${clip.id}/${atlas.file}`);
    const bytes = Buffer.from(image.slice(prefix.length), 'base64');
    if (bytes.readUInt32BE(16) !== layout.cellSize * layout.columns.length || bytes.readUInt32BE(20) !== layout.cellSize * atlas.rows) {
      throw new Error(`Unexpected PNG dimensions for ${species.id}/${clip.id}/${atlas.file}`);
    }
    await writeFile(join(target, atlas.file), bytes);
  }
  await json(join(target, 'clip.json'), clip);
}

async function writePack(target) {
  const server = await createServer({ root, server: { host: '127.0.0.1', port: 0, watch: null }, clearScreen: false });
  let browser;
  try {
    await server.listen();
    const address = server.httpServer?.address();
    if (!address || typeof address === 'string') throw new Error('Could not start creature export server');
    browser = await chromium.launch({
      channel: browserChannel, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });
    const page = await browser.newPage();
    const origin = `http://127.0.0.1:${address.port}/__creature-animation-export__`;
    await page.route(origin, (route) => route.fulfill({
      contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><title>Windscar creature animation export</title>',
    }));
    await page.goto(origin);
    const spec = await page.evaluate(async () => {
      const { createCreatureExportSession, creatureExportSpec } = await import('/src/creatures/exportBrowser.ts');
      window.creatureExport = createCreatureExportSession();
      return creatureExportSpec;
    });

    for (const species of spec.species) {
      const directory = join(target, 'species', checkedId(species.id));
      for (const clip of species.clips) await writeClip(page, directory, species, clip, spec.index);
      await json(join(directory, 'index.json'), {
        id: species.id, label: species.label, ...species.framing,
        clips: species.clips.map(({ id, label }) => ({ id, label, manifest: `${id}/clip.json` })),
      });
      process.stdout.write(`Validated ${species.clips.length} ${species.label} clips\n`);
    }

    const encounters = join(target, 'encounters');
    await mkdir(encounters);
    for (const scene of spec.encounters) await writeFile(join(encounters, `${checkedId(scene.id)}.json`), encounterJson(scene));
    await json(join(target, 'index.json'), spec.index);
    await page.evaluate(() => window.creatureExport.destroy());
  } finally {
    await browser?.close();
    await server.close();
  }
}

await mkdir(pack, { recursive: true });
if (await realpath(pack) !== pack) throw new Error('Animation exports must stay inside this checkout');
const stage = await mkdtemp(join(pack, 'creature-export-'));
if (dirname(await realpath(stage)) !== pack) throw new Error('Temporary creature export is outside its pack directory');
const target = join(stage, 'next');
let keepRecovery = false;
try {
  await mkdir(target);
  await writePack(target);
  try {
    await publishSpritePack(target, destination, join(stage, 'previous'), ['species', 'encounters']);
  } catch (error) {
    keepRecovery = true;
    process.stderr.write(`Validated creature export retained in ${target}\n`);
    throw error;
  }
  process.stdout.write(`Creature pack written to ${destination}\n`);
} finally {
  if (!keepRecovery) await rm(stage, { recursive: true, force: true });
}
