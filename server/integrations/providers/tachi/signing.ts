import { schnorr } from '@noble/curves/secp256k1.js';
import { evmAddressFromPubKey, type EVMSigner } from '@tachibtc/tachi-sdk-ts';
import { getAddress, type Address } from 'viem';
import { ProviderFailure } from '../../provider';

export type SignetSigner = { address: Address; pubKey: string; sign: EVMSigner };
export type SignetRoles = { payer: SignetSigner; verifier: SignetSigner; courier: Address };

function localSigner(value: string | undefined, role: string): SignetSigner {
  const encoded = value?.trim().replace(/^0x/, '') ?? '';
  if (/^[a-f0-9]{64}$/i.test(encoded)) {
    try {
      const key = Buffer.from(encoded, 'hex');
      const pubKey = Buffer.from(schnorr.getPublicKey(key)).toString('hex');
      return { pubKey, address: getAddress(evmAddressFromPubKey(pubKey)), sign: (digest) => schnorr.sign(digest, key) };
    } catch { /* Keep key material outside error messages. */ }
  }
  throw new ProviderFailure(`Configure a dedicated Tachi Signet ${role} key.`);
}

export function signetRoles(): SignetRoles {
  const payer = localSigner(process.env.MUKAEB_TACHI_PAYER_KEY, 'payer');
  const verifier = localSigner(process.env.MUKAEB_TACHI_VERIFIER_KEY, 'verifier');
  const courier = envAddress('MUKAEB_TACHI_COURIER_ADDRESS');
  if (!courier || new Set([payer.address, verifier.address, courier]).size !== 3) {
    throw new ProviderFailure('Configure separate Tachi Signet payer, verifier, and courier addresses.');
  }
  return { payer, verifier, courier };
}

export function envAddress(name: string): Address | undefined {
  const raw = process.env[name]?.trim();
  if (!raw) return;
  try { return getAddress(raw); } catch { return undefined; }
}
