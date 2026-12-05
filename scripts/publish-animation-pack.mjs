import { copyFile, cp, lstat, mkdir, realpath } from 'node:fs/promises';
import { join } from 'node:path';

async function copyPack(source, target, directories) {
  await mkdir(target, { recursive: true });
  for (const directory of directories) {
    await cp(join(source, directory), join(target, directory), { recursive: true, force: true });
  }
  await copyFile(join(source, 'index.json'), join(target, 'index.json'));
}

export async function publishSpritePack(source, destination, backup, directories = ['actors', 'effects']) {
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
  if (published) await copyPack(destination, backup, directories);
  try {
    await copyPack(source, destination, directories);
  } catch (error) {
    if (published) await copyPack(backup, destination, directories);
    throw error;
  }
}
