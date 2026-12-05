import type { Hex } from 'viem';
import type { StoryNetwork } from '../../src/story/model';

export type StorySealFailure = 'name-conflict' | 'transaction-reverted' | 'nonce-conflict' | 'resolver-conflict';

export type StorySealJob = {
  operationId: string;
  fullName: string;
  parent: string;
  network: StoryNetwork;
  publicSeal: string;
  status: 'pending' | 'submitted';
  txHash?: string;
};

export type SealTransaction = { hash: Hex; serialized: Hex; nonce: number };
export type SealReceipt = { status: 'confirming' | 'success' | 'reverted'; blockNumber: bigint };
export class StorySealNameConflict extends Error {}

export interface SealDriver {
  network: Exclude<StoryNetwork, 'fixture'>;
  parent: string;
  issuerKey: string;
  read(job: StorySealJob, blockNumber?: bigint): Promise<string | null>;
  prepare(job: StorySealJob): Promise<SealTransaction>;
  publish(transaction: SealTransaction, job: StorySealJob): Promise<void>;
  receipt(hash: Hex): Promise<SealReceipt | null>;
  confirmedBlock(): Promise<bigint>;
  minedNonce(blockNumber?: bigint): Promise<number>;
}

export interface StorySealGateway {
  submitted(operationId: string, txHash: Hex): Promise<void>;
  verified(operationId: string, txHash?: Hex): Promise<void>;
  failed(operationId: string, code: StorySealFailure): Promise<void>;
}
