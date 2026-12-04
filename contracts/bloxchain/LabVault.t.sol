// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {LabVault} from "./LabVault.sol";

interface VaultTestVm {
    function chainId(uint256 chain) external;
    function addr(uint256 privateKey) external returns (address);
    function sign(uint256 privateKey, bytes32 digest) external returns (uint8 v, bytes32 r, bytes32 s);
    function expectRevert(bytes4 selector) external;
}

contract MockGovernedAccount {
    function open(LabVault vault, bytes32 operation, bytes calldata signature) external {
        vault.open(operation, signature);
    }
}

contract LabVaultTest {
    VaultTestVm private constant vm = VaultTestVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    uint256 private constant REQUESTER = 0x1082;
    bytes32 private constant OPERATION = keccak256("test operation");

    LabVault private vault;
    MockGovernedAccount private account;

    function setUp() public {
        vm.chainId(11155111);
        account = new MockGovernedAccount();
        vault = new LabVault(address(account), vm.addr(REQUESTER));
    }

    function authorize(uint256 key, bytes32 operation) private returns (bytes memory) {
        bytes32 digest = keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", vault.requestDigest(operation)));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, digest);
        return abi.encodePacked(r, s, v);
    }

    function testSeparateApprovalAndOneOpening() public {
        bytes memory authorization = authorize(REQUESTER, OPERATION);
        vm.expectRevert(LabVault.InvalidRole.selector);
        vault.open(OPERATION, authorization);
        account.open(vault, OPERATION, authorization);
        require(vault.opened(OPERATION));
        vm.expectRevert(LabVault.AlreadyOpened.selector);
        account.open(vault, OPERATION, authorization);
    }

    function testRejectsSignatureForAnotherOperation() public {
        bytes memory authorization = authorize(REQUESTER, OPERATION);
        vm.expectRevert(LabVault.InvalidRequest.selector);
        account.open(vault, keccak256("different operation"), authorization);
    }

    function testRejectsMainnetDeployment() public {
        address requester = vm.addr(REQUESTER);
        vm.chainId(1);
        vm.expectRevert(LabVault.InvalidRole.selector);
        new LabVault(address(account), requester);
    }
}
