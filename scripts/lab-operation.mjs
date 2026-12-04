import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { labAccessFile } from './lab-access.mjs';

const [command, station, priorId] = process.argv.slice(2);
if (command !== 'setup' || !['ens', 'tachi', 'bloxchain'].includes(station)) {
  throw Error('Usage: npm run lab:operation -- setup ens|tachi|bloxchain [previous-operation-id]');
}
const { endpoint, setupKey, proxyKey } = JSON.parse(await readFile(labAccessFile, 'utf8'));
const base = new URL(endpoint);
if (base.hostname !== '127.0.0.1' || base.protocol !== 'http:') throw Error('The setup API must be local.');
const operations = new URL('/api/integrations/operations/', base);
async function call(url, key, body) {
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET', headers: { 'x-mukaeb-lab': key, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw Error(`The Lab returned ${res.status}. Check the local Lab configuration.`);
  return res.json();
}

const started = await call(new URL('/api/integrations/setup', base), setupKey,
  { id: priorId || randomUUID(), mode: 'testnet', station, action: 'provision', input: {} });
console.log(`Lab operation ${started.id}`);
let operation = started;
for (let i = 0; operation.status === 'running' && i < 120; i++) {
  await delay(1000);
  operation = await call(new URL(operation.id, operations), proxyKey);
}
console.log(JSON.stringify(operation, null, 2));
if (operation.status !== 'confirmed' && operation.status !== 'ready') process.exitCode = 1;
