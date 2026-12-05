import { readdir, readFile } from 'node:fs/promises';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const max = 300;
const skippedDirectories = new Set([
  '.git', '.evidence', '.social-exports', '.integration-lab', '.story-worker', '.spacetime', '.spacetime-data',
  'node_modules', 'dist', 'coverage', 'playwright-report', 'test-results',
]);
const generatedPaths = new Set(['src/module_bindings', 'contracts/tachi/out', 'contracts/tachi/cache', 'contracts/bloxchain/out', 'contracts/bloxchain/cache']);
const generatedFiles = new Set(['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock']);
const sourceExtensions = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.css', '.html', '.json', '.yaml', '.yml',
  '.sh', '.ps1', '.cmd', '.bat', '.sql', '.rs', '.sol', '.wgsl', '.glsl', '.vert', '.frag',
]);
const overLimit = [];
let files = 0;

async function countFiles(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    const name = relative(root, path).split(sep).join('/');
    if (entry.isDirectory()) {
      if (!skippedDirectories.has(entry.name) && !generatedPaths.has(name)) await countFiles(path);
      continue;
    }
    if (!entry.isFile() || generatedFiles.has(entry.name) || !sourceExtensions.has(extname(entry.name))) continue;
    const content = await readFile(path, 'utf8');
    const lines = content === '' ? 0 : content.replace(/(?:\r\n|\n|\r)$/, '').split(/\r\n|\n|\r/).length;
    files++;
    if (lines > max) overLimit.push(`${name} (${lines} lines)`);
  }
}

await countFiles(root);
if (overLimit.length) {
  console.error(`Handwritten files must be ${max} lines or fewer.\n${overLimit.sort().join('\n')}`);
  process.exitCode = 1;
} else {
  console.log(`${files} handwritten files checked. All are ${max} lines or fewer.`);
}
