import { createServer } from 'node:http';
import { expect, it, vi } from 'vitest';
import { sepoliaReadContext } from './sepolia';

it('rejects a mainnet RPC before passing the client to any signer', async () => {
  const server = createServer((_req, res) => res.end(JSON.stringify({ jsonrpc: '2.0', result: '0x1', id: 0 })));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Missing test listener');
    vi.stubEnv('SEPOLIA_RPC_URL', `http://127.0.0.1:${address.port}`);
    await expect(sepoliaReadContext()).rejects.toThrow(/not Ethereum Sepolia/);
  } finally {
    vi.unstubAllEnvs();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
