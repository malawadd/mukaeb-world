import { readFileSync } from 'node:fs';
import { getAddress, isAddress, zeroAddress, type Address } from 'viem';
import { ProviderFailure } from '../integrations/provider';
import { marketChainId, poolIdentifier } from './bank-abi';
import type { PoolKey, TownDeployment, TownPool } from './bank-types';

export const manifestPath = () => process.env.MARKET_DEPLOYMENT_FILE || '.integration-lab/caravan-exchange.json';

function address(value: unknown): Address {
  if (typeof value !== 'string' || !isAddress(value)) throw new Error('Invalid contract address');
  return getAddress(value);
}

function object(value: unknown) {
  if (typeof value !== 'object' || !value || Array.isArray(value)) throw new Error('Invalid manifest record');
  return value as Record<string, unknown>;
}

export function loadMarketDeployment(): TownDeployment {
  try {
    const data = object(JSON.parse(readFileSync(manifestPath(), 'utf8')));
    if (data.chainId !== marketChainId) throw new Error('Wrong chain');
    const tokenData = object(data.tokens);
    const tokens = { wind: address(tokenData.wind), glass: address(tokenData.glass) };
    if (tokens.wind === tokens.glass || tokens.wind === zeroAddress || tokens.glass === zeroAddress) throw new Error('Invalid currencies');
    const [currency0, currency1] = [tokens.wind, tokens.glass].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
    const pools: TownDeployment['pools'] = {};
    const poolData = object(data.pools);
    for (const kind of ['standard', 'guarded'] satisfies TownPool[]) {
      if (poolData[kind] === undefined) continue;
      const saved = object(poolData[kind]);
      const fields = object(saved.key);
      const key: PoolKey = {
        currency0: address(fields.currency0), currency1: address(fields.currency1), fee: 3000, tickSpacing: 60,
        hooks: address(fields.hooks),
      };
      if (key.currency0 !== currency0 || key.currency1 !== currency1 || fields.fee !== key.fee || fields.tickSpacing !== key.tickSpacing
        || (kind === 'standard' ? key.hooks !== zeroAddress : (BigInt(key.hooks) & 0x3fffn) !== 0x2ac0n)) {
        throw new Error('Invalid pool key');
      }
      const id = poolIdentifier(key);
      if (id !== saved.id) throw new Error('Wrong pool identifier');
      pools[kind] = { key, id };
    }
    const roles = { checkout: address(data.checkout), checkoutIssuer: address(data.checkoutIssuer), treasury: address(data.treasury) };
    if (Object.values(roles).includes(zeroAddress)) throw new Error('Invalid settlement roles');
    return { chainId: marketChainId, tokens, pools, ...roles };
  } catch {
    throw new ProviderFailure('The Caravan Exchange testnet deployment manifest is unavailable or invalid.');
  }
}
