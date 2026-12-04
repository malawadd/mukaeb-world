import { copyFile, cp, lstat, mkdir, realpath } from 'node:fs/promises';
import { join } from 'node:path';

async function copyPack(source, target) {
  await mkdir(target, { recursive: true });
  for (const directory of ['actors', 'effects']) {
    await cp(join(source, directory), join(target, directory), { recursive: true, force: true });
  }
  await copyFile(join(source, 'index.json'), join(target, 'index.json'));
}

export async function publishSpritePack(source, destination, backup) {
  const existing = await lstat(destination).catch((error) => {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  });
  if (existing && (!existing.isDirectory() || existing.isSymbolicLink() || await realpath(destination) !== destination)) {
    throw new Error('Existing sprite pack must be a local directory');
  }
  const published = existing && await lstat(join(destination, 'index.json')).catch((error) => {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  });
  if (published) await copyPack(destination, backup);
  try {
    await copyPack(source, destination);
  } catch (error) {
    if (published) await copyPack(backup, destination);
    throw error;
  }
}
