import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { labAccessFile } from './lab-access.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
const numericPort = (value) => /^\d{4,5}$/.test(value ?? '') && Number(value) < 65536;
const port = opt('--port', '5220');
const backendPort = opt('--api-port', '5221');
if (!numericPort(port) || !numericPort(backendPort) || port === backendPort) throw Error('Choose different valid Lab ports.');
const children = new Set();
const key = () => randomBytes(32).toString('hex');
const proxyKey = key();
const setupKey = key();
const origin = `http://127.0.0.1:${port}`;
const endpoint = `http://127.0.0.1:${backendPort}`;
const root = fileURLToPath(new URL('../', import.meta.url));

function launch(argv, env) {
  const child = spawn(process.execPath, argv, { cwd: root, env, stdio: 'inherit', windowsHide: true });
  children.add(child);
  const done = new Promise((resolve) => {
    child.once('error', () => resolve(1));
    child.once('exit', (code) => resolve(code ?? 0));
  }).finally(() => children.delete(child));
  return { done };
}

function stop() { for (const child of children) child.kill(); }
process.once('SIGINT', stop);
process.once('SIGTERM', stop);

const backend = launch(['--experimental-sqlite', '--import', 'tsx', 'server/integrations/start.ts'], {
  ...process.env, MUKAEB_LAB_PROXY_KEY: proxyKey, MUKAEB_LAB_SETUP_KEY: setupKey,
  MUKAEB_LAB_ORIGIN: origin, MUKAEB_LAB_BACKEND_PORT: backendPort,
  MUKAEB_LAB_TESTNET: args.includes('--testnet') ? '1' : '0',
  MUKAEB_LAB_CODEX: args.includes('--no-codex') ? '0' : '1',
});

try {
  const ready = await Promise.race([backend.done.then(() => false), (async () => {
    const deadline = Date.now() + 120_000;
    while (Date.now() < deadline) {
      const headers = { 'x-mukaeb-lab': proxyKey };
      const signal = AbortSignal.timeout(1200);
      const [lab, market] = await Promise.all(['/api/integrations/status', '/api/market/status'].map(async (path) => {
        const response = await fetch(`${endpoint}${path}`, { headers, signal }).catch(() => null);
        return response?.ok ? response.json().catch(() => null) : null;
      }));
      if (lab?.enabled && typeof market?.testnet === 'boolean') return true;
      await delay(200);
      if (!children.size) return false;
    }
    return false;
  })()]);
  if (!ready) throw Error(`The Lab and Caravan Exchange routes did not start on port ${backendPort}. Check the backend error or choose an unused --api-port.`);
  await mkdir(new URL('../.integration-lab/', import.meta.url), { recursive: true });
  await writeFile(labAccessFile, JSON.stringify({ endpoint, proxyKey, setupKey }), { mode: 0o600 });
  const frontend = launch(['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', port, '--strictPort',
    '--bypass-lock', ...(args.includes('--profile-db') ? ['--mode', 'db'] : [])], {
    ...process.env, VITE_INTEGRATION_LAB: '1', MUKAEB_LAB_PROXY_KEY: proxyKey, MUKAEB_LAB_BACKEND_URL: endpoint,
  });
  process.exitCode = await Promise.race([frontend.done, backend.done]);
} finally {
  stop();
  const access = await readFile(labAccessFile, 'utf8').catch(() => '');
  if (access.includes(setupKey)) await unlink(labAccessFile).catch(() => undefined);
}
