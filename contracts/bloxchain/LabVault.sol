// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

/// @notice A testnet door. The requester authorizes the operation and the
/// governed account must call this contract after its reviewer approves it.
contract LabVault {
    error InvalidRole();
    error InvalidRequest();
    error AlreadyOpened();

    uint256 private constant SEPOLIA = 11155111;
    uint256 private constant SECP256K1_HALF_ORDER =
        0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0;

    address public immutable governedAccount;
    address public immutable requester;
    mapping(bytes32 => bool) public opened;

    event VaultOpened(bytes32 indexed operation);

    constructor(address account, address authorizedRequester) {
        if (block.chainid != SEPOLIA || account.code.length == 0 || authorizedRequester == address(0)) {
            revert InvalidRole();
        }
        governedAccount = account;
        requester = authorizedRequester;
    }

    function requestDigest(bytes32 operation) public view returns (bytes32) {
        return keccak256(abi.encode(block.chainid, address(this), operation));
    }

    function open(bytes32 operation, bytes calldata signature) external {
        if (msg.sender != governedAccount) revert InvalidRole();
        if (opened[operation]) revert AlreadyOpened();
        if (signature.length != 65) revert InvalidRequest();

        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly ("memory-safe") {
            r := calldataload(signature.offset)
            s := calldataload(add(signature.offset, 32))
            v := byte(0, calldataload(add(signature.offset, 64)))
        }
        bytes32 hash = keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", requestDigest(operation)));
        if ((v != 27 && v != 28) || uint256(s) > SECP256K1_HALF_ORDER || ecrecover(hash, v, r, s) != requester) {
            revert InvalidRequest();
        }
        opened[operation] = true;
        emit VaultOpened(operation);
    }
}
