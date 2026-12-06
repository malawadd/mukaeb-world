import { readFile } from 'node:fs/promises';
import type { Abi } from 'viem';

type Artifact = { abi: Abi; evm: { bytecode: { object: string } } };

export async function compileGuild() {
  const { default: solc } = await import('solc');
  const sources = Object.fromEntries(await Promise.all(['GuildCoin', 'GuildRegistrar', 'ShopVault'].map(async (name) => [
    `${name}.sol`, { content: await readFile(new URL(`../contracts/market/src/${name}.sol`, import.meta.url), 'utf8') },
  ])));
  const output = JSON.parse(solc.compile(JSON.stringify({
    language: 'Solidity', sources, settings: {
      evmVersion: 'cancun', optimizer: { enabled: true, runs: 200 },
      outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } },
    },
  }))) as { contracts?: Record<string, Record<string, Artifact>>;
    errors?: { severity: string; formattedMessage: string }[] };
  function artifact(name: string) {
    const built = output.contracts?.[`${name}.sol`]?.[name];
    if (!built) throw new Error(output.errors?.map((error) => error.formattedMessage).join('\n') || 'Guild compiler failed.');
    return { abi: built.abi, bytecode: `0x${built.evm.bytecode.object}` as const };
  }
  return { registrar: artifact('GuildRegistrar'), vault: artifact('ShopVault') };
}
