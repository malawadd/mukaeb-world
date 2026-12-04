import { spawn, spawnSync } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const data = join(root, '.spacetime-data');
const requiredVersion = '2.17.0';
const windows = process.platform === 'win32';
const children = new Set();
let interrupted = false;

function discoverCli() {
  const override = process.env.SPACETIME_CLI;
  const installedOnWindows = windows && process.env.LOCALAPPDATA
    ? join(process.env.LOCALAPPDATA, 'SpacetimeDB', 'spacetime.exe')
    : null;
  const candidates = override ? [override] : ['spacetime', installedOnWindows].filter(Boolean);
  for (const exe of candidates) {
    const result = spawnSync(exe, ['--version'], { encoding: 'utf8', windowsHide: true });
    if (result.status === 0 && result.stdout.includes(`spacetimedb tool version ${requiredVersion};`)) return exe;
  }
  throw new Error(`SpacetimeDB CLI ${requiredVersion} is required. Put spacetime on PATH or set SPACETIME_CLI to its executable.`);
}

function launch(executable, args, env = process.env) {
  const child = spawn(executable, args, { cwd: root, env, stdio: 'inherit', windowsHide: true });
  children.add(child);
  const exit = new Promise((resolve) => {
    function finish(error) {
      children.delete(child);
      resolve(error);
    }
    child.once('error', finish);
    child.once('exit', (code, signal) => {
      finish(code === 0 ? null : new Error(`${executable} exited with ${signal ?? code}.`));
    });
  });
  return { exit };
}

function stopChildren() {
  for (const child of children) {
    if (!child.pid) continue;
    if (windows) {
      spawnSync('taskkill.exe', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
    } else {
      child.kill();
    }
  }
}

function handleInterrupt() {
  interrupted = true;
  stopChildren();
}

function checkPort(host, port) {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', () => reject(new Error(`Cannot listen on ${host}:${port}. Free the port before starting SpacetimeDB.`)));
    server.listen(port, host, () => server.close(resolve));
  });
}

async function waitForServer(origin, server) {
  const limit = Date.now() + 20_000;
  let exited = false;
  const startup = async () => {
    while (!interrupted && !exited && Date.now() < limit) {
      const response = await fetch(`${origin}/v1/ping`, { signal: AbortSignal.timeout(500) }).catch(() => null);
      if (response?.ok) return;
      await delay(200);
    }
    if (!interrupted && !exited) throw new Error('Local SpacetimeDB startup timed out.');
  };
  await Promise.race([startup(), server.exit.then((error) => {
    exited = true;
    throw error ?? new Error('SpacetimeDB exited before it was ready.');
  })]);
}

async function main() {
  const config = JSON.parse(await readFile(join(root, 'spacetime.json'), 'utf8'));
  const url = new URL(config.server);
  if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || url.href !== `${url.origin}/`) {
    throw new Error('The development database must use an HTTP address bound to 127.0.0.1.');
  }

  const cli = discoverCli();
  const cliConfig = ['--config-path', join(data, 'cli.toml')];
  const modulePath = config['module-path'];
  await checkPort(url.hostname, Number(url.port || '80'));
  await mkdir(data, { recursive: true });

  const typecheck = await launch(process.execPath, [
    join(root, 'node_modules', 'typescript', 'bin', 'tsc'), '--project', join(root, modulePath, 'tsconfig.json'),
  ]).exit;
  if (typecheck) throw typecheck;
  if (interrupted) return;

  const server = launch(cli, [
    ...cliConfig, 'start', '--listen-addr', `${url.hostname}:${url.port || '80'}`, '--data-dir', data,
    '--jwt-pub-key-path', join(data, 'id_ecdsa.pub'), '--jwt-priv-key-path', join(data, 'id_ecdsa'), '--non-interactive',
  ]);
  await waitForServer(url.origin, server);
  if (interrupted) return;

  const publish = await launch(cli, [
    ...cliConfig, 'publish', config.database, '--server', url.origin, '--module-path', modulePath,
    '--no-config', '--yes=skip-login,remote', '--delete-data=never',
  ]).exit;
  if (publish) throw publish;
  if (interrupted) return;

  const vite = launch(process.execPath, [
    join(root, 'node_modules', 'vite', 'bin', 'vite.js'), '--mode', 'db', ...process.argv.slice(2),
  ], {
    ...process.env,
    VITE_PROFILE_MODE: 'spacetime',
    VITE_SPACETIME_HOST: url.origin,
    VITE_SPACETIME_DATABASE: config.database,
  });
  const error = await Promise.race([vite.exit, server.exit.then(() => new Error('Local SpacetimeDB stopped.'))]);
  if (error) throw error;
}

process.once('SIGINT', handleInterrupt);
process.once('SIGTERM', handleInterrupt);
try {
  await main();
} catch (error) {
  if (!interrupted) {
    console.error(error.message);
    process.exitCode = 1;
  }
} finally {
  stopChildren();
}
