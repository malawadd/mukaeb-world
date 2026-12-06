import { encodeAbiParameters, keccak256, parseAbi, parseAbiParameters } from 'viem';
import type { PoolKey } from './bank-types';

export const marketChainId = 11155111 as const;
export const poolManager = '0xE03A1074c86CFeDd5C142C4F04F1a1536e203543';
export const positionManager = '0x429ba70129df741B2Ca2a85BC3A2a3328e5c09b4';
export const stateView = '0xe1dd9c3fa50edb962e442f60dfbc432e24537e4c';
export const quoter = '0x68aFa8b853cAa7a2D40B0F6AEE5C4DbC147C8244';
export const universalRouter = '0x7E4f6c5e954Da5c61B3423D81E2277431Ac043f3';
export const permit2 = '0x000000000022D473030F116dDEE9F6B43aC78BA3';
export const poolTuple = '(address currency0, address currency1, uint24 fee, int24 tickSpacing, address hooks)';
export const offerTuple = '(bytes32 orderId, address buyer, address seller, address token, uint256 amount, uint64 deadline)';
export const poolParam = parseAbiParameters(poolTuple);
export const packActions = parseAbiParameters('bytes actions, bytes[] params');
export const swapParam = parseAbiParameters(`(${poolTuple} poolKey, bool zeroForOne, uint128 amountIn, uint128 amountOutMinimum, uint256 minHopPriceX36, bytes hookData)`);
export const coinLimitParams = parseAbiParameters('address currency, uint256 amount');
export const quoterAbi = parseAbi([
  `function quoteExactInputSingle((${poolTuple} poolKey, bool zeroForOne, uint128 exactAmount, bytes hookData) params) returns (uint256 amountOut, uint256 gasEstimate)`,
]);
export const stateViewAbi = parseAbi(['function getLiquidity(bytes32 poolId) view returns (uint128 liquidity)']);
export const routerAbi = parseAbi(['function execute(bytes commands, bytes[] inputs, uint256 deadline) payable']);
export const permitAbi = parseAbi([
  'function allowance(address user, address token, address spender) view returns (uint160 amount, uint48 expiration, uint48 nonce)',
  'function approve(address token, address spender, uint160 amount, uint48 expiration)',
]);
export const checkoutAbi = parseAbi([
  `function buy(${offerTuple} offer, bytes signature)`,
  'function issuer() view returns (address)',
  'function wind() view returns (address)',
  'function glass() view returns (address)',
  'function paid(bytes32 orderId) view returns (bool)',
  'event Sale(bytes32 indexed orderId, address indexed buyer, address indexed seller, address token, uint256 amount)',
]);
export const poolEvents = parseAbi([
  'event Initialize(bytes32 indexed id, address indexed currency0, address indexed currency1, uint24 fee, int24 tickSpacing, address hooks, uint160 sqrtPriceX96, int24 tick)',
  'event ModifyLiquidity(bytes32 indexed id, address indexed sender, int24 tickLower, int24 tickUpper, int256 liquidityDelta, bytes32 salt)',
  'event Swap(bytes32 indexed id, address indexed sender, int128 amount0, int128 amount1, uint160 sqrtPriceX96, uint128 liquidity, int24 tick, uint24 fee)',
]);
export const reserveAbi = parseAbi([
  'function paused() view returns (bool)',
  'function cap() view returns (uint128)',
  'function netOutflow() view returns (int256)',
  'function reserveCurrency() view returns (address)',
  'function manager() view returns (address)',
  'function treasury() view returns (address)',
  'function poolId() view returns (bytes32)',
  'event ReserveUpdated(bytes32 indexed poolId, int256 netOutflow, uint128 cap)',
]);

export function poolIdentifier(key: PoolKey) {
  return keccak256(encodeAbiParameters(poolParam, [key]));
}
