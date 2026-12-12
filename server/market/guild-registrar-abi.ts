import { parseAbi } from 'viem';

const common = [
  'function finalizeLicense(bytes32 licenseId, bytes32 ensProof)',
  'function refundLicense(bytes32 licenseId)',
  'function ownerLicense(address) view returns (bytes32)',
  'function labelLicense(bytes32) view returns (bytes32)',
  'function operator() view returns (address)',
  'function glass() view returns (address)',
  'function wind() view returns (address)',
  'function PITCH_COUNT() view returns (uint16)',
  'event LicenseFinalized(bytes32 indexed licenseId, address indexed vault, bytes32 ensProof)',
  'event LicenseRefunded(bytes32 indexed licenseId, address indexed owner, uint128 fee)',
] as const;

export const registrarAbi = parseAbi([...common,
  'function predecessor() view returns (address)',
  'function buyLicense(bytes32 licenseId, uint16 pitch, bytes32 label, address agent, uint64 validUntil)',
  'function pitchLicense(uint16) view returns (bytes32)',
  'function beginMigration(bytes32 licenseId,uint16 pitch,bytes32 label,address owner,address agent)',
  'function licenses(bytes32 licenseId) view returns (address owner,address vault,address agent,bytes32 label,uint128 fee,uint64 refundAfter,uint16 pitch,uint8 status,bytes32 ensProof)',
  'event LicenseStarted(bytes32 indexed licenseId, address indexed owner, address indexed vault, uint16 pitch, bytes32 label, address agent, uint64 refundAfter, uint128 fee)',
]);

export const legacyRegistrarAbi = parseAbi([...common,
  'function buyLicense(bytes32 licenseId, uint8 pitch, bytes32 label, address agent, uint64 validUntil)',
  'function pitchLicense(uint8) view returns (bytes32)',
  'function beginMigration(bytes32 licenseId,uint8 pitch,bytes32 label,address owner,address agent)',
  'function licenses(bytes32 licenseId) view returns (address owner,address vault,address agent,bytes32 label,uint128 fee,uint64 refundAfter,uint8 pitch,uint8 status,bytes32 ensProof)',
  'event LicenseStarted(bytes32 indexed licenseId, address indexed owner, address indexed vault, uint8 pitch, bytes32 label, address agent, uint64 refundAfter, uint128 fee)',
]);
