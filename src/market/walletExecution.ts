import { decodeAbiParameters, decodeFunctionData, encodePacked, isAddressEqual, parseAbi, parseAbiParameters, zeroHash,
  type Address, type Hex } from 'viem';
import type { MarketTransaction } from './protocol';

// MetaMask Smart Accounts' published Delegation Framework 1.3.0 deployment.
// https://github.com/MetaMask/smart-accounts-kit/blob/main/packages/delegation-deployments/src/contractAddresses.ts
const manager = '0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3';
const redeemAbi = parseAbi(['function redeemDelegations(bytes[] permissionContexts,bytes32[] modes,bytes[] executionCallDatas)']);
const delegationContext = parseAbiParameters('(address delegate,address delegator,bytes32 authority,(address enforcer,bytes terms,bytes args)[] caveats,uint256 salt,bytes signature)[]');

type WalletExecution = { from: Address; to: Address | null; input: Hex; value: bigint };

export function matchesMarketWalletCall(transaction: WalletExecution, owner: Address, expected: MarketTransaction,
  allowDelegation = false) {
  if (!transaction.to || !isAddressEqual(transaction.from, owner) || transaction.value !== BigInt(expected.value)) return false;
  if (isAddressEqual(transaction.to, expected.to)) return transaction.input.toLowerCase() === expected.data.toLowerCase();
  if (!allowDelegation || !isAddressEqual(transaction.to, manager) || transaction.value !== 0n) return false;
  try {
    const { args: [contexts, modes, calls] } = decodeFunctionData({ abi: redeemAbi, data: transaction.input });
    if (contexts.length !== 1 || modes.length !== 1 || calls.length !== 1 || modes[0] !== zeroHash) return false;
    // ERC-7579 single execution encodes the target, value and calldata in that order.
    const packed = encodePacked(['address', 'uint256', 'bytes'], [expected.to, 0n, expected.data]);
    if (calls[0].toLowerCase() !== packed.toLowerCase()) return false;
    const [delegations] = decodeAbiParameters(delegationContext, contexts[0]);
    const root = delegations.at(-1);
    return !root || isAddressEqual(root.delegator, owner);
  } catch { return false; }
}
