import { resolve } from 'node:path';
import { createLabServer } from './http';
import { codexDialogue } from './model';
import { LabRuntime } from './runtime';
import { OperationStore } from './store';

if (!process.env.MUKAEB_LAB_PROXY_KEY || !process.env.MUKAEB_LAB_SETUP_KEY || !process.env.MUKAEB_LAB_ORIGIN) {
  throw new Error('Start the backend with npm run dev:lab.');
}

try { process.loadEnvFile('.env.integrations.local'); }
catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }

const testnet = process.env.MUKAEB_LAB_TESTNET === '1';
const providers = testnet ? await loadProviders() : undefined;
const store = new OperationStore(resolve('.integration-lab', 'operations.sqlite'));
const runtime = new LabRuntime(store, { testnet, model: process.env.MUKAEB_LAB_CODEX === '0' ? undefined : codexDialogue, providers });
const server = createLabServer(runtime, {
  key: process.env.MUKAEB_LAB_PROXY_KEY, setupKey: process.env.MUKAEB_LAB_SETUP_KEY, origin: process.env.MUKAEB_LAB_ORIGIN,
});
const port = Number(process.env.MUKAEB_LAB_BACKEND_PORT || 5221);
server.listen(port, '127.0.0.1', () => console.log(`Integration backend ready on port ${port}`));

async function loadProviders() {
  const [{ ensProvider }, { hederaProvider }, { uniswapProvider }, { tachiProvider }, { bloxchainProvider }] = await Promise.all([
    import('./providers/ens'), import('./providers/hedera'), import('./providers/uniswap'),
    import('./providers/tachi'), import('./providers/bloxchain'),
  ]);
  return { ens: ensProvider, hedera: hederaProvider, uniswap: uniswapProvider, tachi: tachiProvider, bloxchain: bloxchainProvider };
}
