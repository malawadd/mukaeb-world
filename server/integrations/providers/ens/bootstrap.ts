import { encodeFunctionData, erc20Abi, getAddress, keccak256, parseAbi, stringToHex, zeroAddress, zeroHash } from 'viem';
import { OperationPending, ProviderFailure, type ProviderContext } from '../../provider';
import { sepoliaTransaction, type SepoliaSigner } from '../../signing/sepolia';

// Official ENSv2 Sepolia deployments. Resolution itself uses viem's Universal Resolver.
const factory = getAddress('0xda70306c98e97ece36f997a21368e53298572991');
const resolverImpl = getAddress('0x115eb53f0c60696633855f90b138178fb40b2b2c');
const registrar = getAddress('0xf633e7fc17e2bbe0d0965d18ec1821dcb754a3d3');
const registry = getAddress('0xd4ebcbbdf463c9c45784603db0ddd499bc44a8b4');
const paymentToken = getAddress('0x240b0316df57887dbbe58b586508b19e633a14aa');
const registrationTerm = 31_536_000n;
const ownerRole = 1n | (1n << 4n);
const factoryAbi = parseAbi([
  'function predictProxyAddress(address deployer, uint256 salt) view returns (address proxy)',
  'function deployProxy(address implementation, uint256 salt, bytes data) returns (address proxy)',
]);
const resolverAbi = parseAbi(['function initialize((address account, uint256 roleBitmap)[] grants, bytes[] calls)']);
const registrarAbi = parseAbi([
  'function isAvailable(string label) view returns (bool)',
  'function getRegisterPrice(string label, uint64 duration, address paymentToken) view returns (uint256 base, uint256 premium)',
  'function makeCommitment(string label, address owner, bytes32 secret, address subregistry, address resolver, uint64 duration, bytes32 referrer) pure returns (bytes32)',
  'function commit(bytes32 commitment)',
  'function commitmentAt(bytes32 commitment) view returns (uint64)',
  'function MIN_COMMITMENT_AGE() view returns (uint64)',
  'function register(string label, address owner, bytes32 secret, address subregistry, address resolver, uint64 duration, address paymentToken, bytes32 referrer) returns (uint256)',
]);
const registryAbi = parseAbi([
  'function findTokenId(string label) view returns (uint256)',
  'function getOwner(uint256 anyId) view returns (address)',
  'function getResolver(string label) view returns (address)',
  'function setResolver(uint256 anyId, address resolver)',
]);
const mockUsdcAbi = parseAbi(['function mint(address to, uint256 amount)']);

export const bootstrapSteps = ['ens-resolver', 'ens-test-funds', 'ens-registrar-approval', 'ens-commit', 'ens-register', 'ens-set-resolver'];

export async function registerParent(parent: string, signer: SepoliaSigner, context: ProviderContext, resolverOwnerRole = ownerRole) {
  const [label, suffix, ...tail] = parent.split('.');
  if (!label || label.length < 5 || suffix !== 'eth' || tail.length) {
    throw new ProviderFailure('Automatic test registration supports a fresh second-level .eth name at least five characters long.');
  }
  const { publicClient: read, account } = signer;
  const tokenId = () => read.readContract({ address: registry, abi: registryAbi, functionName: 'findTokenId', args: [label] });
  const id = await tokenId();
  const owner = await read.readContract({ address: registry, abi: registryAbi, functionName: 'getOwner', args: [id] });
  if (owner !== zeroAddress && owner.toLowerCase() !== account.address.toLowerCase()) {
    throw new ProviderFailure('The configured ENS parent is owned by another account.');
  }
  const currentResolver = owner === zeroAddress ? zeroAddress : await read.readContract({ address: registry, abi: registryAbi, functionName: 'getResolver', args: [label] });
  if (currentResolver !== zeroAddress) return currentResolver;

  const resolverScope = resolverOwnerRole === ownerRole ? 'Mukaeb Lab' : 'Mukaeb Story QA';
  const salt = BigInt(keccak256(stringToHex(`${resolverScope} ENS resolver v1 ${parent}`)));
  const resolver = await read.readContract({ address: factory, abi: factoryAbi, functionName: 'predictProxyAddress', args: [account.address, salt] });
  if (!(await read.getCode({ address: resolver })) || context.stepState('ens-resolver')) {
    const initializer = encodeFunctionData({ abi: resolverAbi, functionName: 'initialize', args: [[{ account: account.address, roleBitmap: resolverOwnerRole }], []] });
    await sepoliaTransaction(context, signer, 'ens-resolver', {
      to: factory, data: encodeFunctionData({ abi: factoryAbi, functionName: 'deployProxy', args: [resolverImpl, salt, initializer] }),
    });
  }
  if (owner !== zeroAddress) {
    await sepoliaTransaction(context, signer, 'ens-set-resolver', { to: registry,
      data: encodeFunctionData({ abi: registryAbi, functionName: 'setResolver', args: [id, resolver] }) });
    return resolver;
  }

  if (!await read.readContract({ address: registrar, abi: registrarAbi, functionName: 'isAvailable', args: [label] })) {
    throw new ProviderFailure('The configured Sepolia ENS parent is unavailable.');
  }
  const [base, premium] = await read.readContract({ address: registrar, abi: registrarAbi, functionName: 'getRegisterPrice', args: [label, registrationTerm, paymentToken] });
  const total = base + premium;
  if (total > 25_000_000n) throw new ProviderFailure('The ENS registration exceeds the 25 test USDC setup cap.');
  const balance = await read.readContract({ address: paymentToken, abi: erc20Abi, functionName: 'balanceOf', args: [account.address] });
  if (balance < total || context.stepState('ens-test-funds')) {
    await sepoliaTransaction(context, signer, 'ens-test-funds', { to: paymentToken,
      data: encodeFunctionData({ abi: mockUsdcAbi, functionName: 'mint', args: [account.address, total - (balance > total ? total : balance)] }) });
  }
  const allowance = await read.readContract({ address: paymentToken, abi: erc20Abi, functionName: 'allowance', args: [account.address, registrar] });
  if (allowance < total || context.stepState('ens-registrar-approval')) {
    await sepoliaTransaction(context, signer, 'ens-registrar-approval', { to: paymentToken,
      data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [registrar, total] }) });
  }

  // Deterministic for recovery. The debug logs and operation store never receive the signature.
  const commitmentSalt = keccak256(await account.signMessage({ message: `Mukaeb Lab ENSv2 Sepolia commitment for ${parent}` }));
  const common = [label, account.address, commitmentSalt, zeroAddress, resolver, registrationTerm] as const;
  const commitment = await read.readContract({ address: registrar, abi: registrarAbi, functionName: 'makeCommitment', args: [...common, zeroHash] });
  let committedAt = await read.readContract({ address: registrar, abi: registrarAbi, functionName: 'commitmentAt', args: [commitment] });
  if (!committedAt || context.stepState('ens-commit')) {
    await sepoliaTransaction(context, signer, 'ens-commit', { to: registrar,
      data: encodeFunctionData({ abi: registrarAbi, functionName: 'commit', args: [commitment] }) });
    committedAt = await read.readContract({ address: registrar, abi: registrarAbi, functionName: 'commitmentAt', args: [commitment] });
  }
  const [age, block] = await Promise.all([
    read.readContract({ address: registrar, abi: registrarAbi, functionName: 'MIN_COMMITMENT_AGE' }), read.getBlock(),
  ]);
  if (!committedAt || block.timestamp < committedAt + age) {
    throw new OperationPending('ENS is waiting for the test registration commitment to mature. Continue this setup after the next minute.');
  }
  await sepoliaTransaction(context, signer, 'ens-register', { to: registrar, data: encodeFunctionData({
    abi: registrarAbi, functionName: 'register', args: [...common, paymentToken, zeroHash],
  }) });
  return resolver;
}
