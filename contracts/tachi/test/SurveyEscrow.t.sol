// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {SurveyEscrow, ISurveyToken} from "../src/SurveyEscrow.sol";
import {SurveyTestToken} from "../src/SurveyTestToken.sol";

interface Vm {
    function prank(address sender) external;
    function warp(uint256 timestamp) external;
    function expectRevert(bytes4 selector) external;
}

contract SurveyEscrowTest {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    bytes32 private constant ID = keccak256("survey");
    bytes32 private constant PROOF = keccak256("ridge,well");
    address private constant COURIER = address(0xca11);
    address private constant VERIFIER = address(0xfee1);
    uint256 private constant AMOUNT = 2e6;

    SurveyTestToken private token;
    SurveyEscrow private escrow;
    uint64 private expires;

    function setUp() public {
        token = new SurveyTestToken();
        escrow = new SurveyEscrow(ISurveyToken(address(token)));
        expires = uint64(block.timestamp + 30);
        token.approve(address(escrow), AMOUNT);
        escrow.fund(ID, COURIER, VERIFIER, AMOUNT, expires, PROOF);
    }

    function testOnlyVerifierWithBothSealsCanRelease() public {
        vm.expectRevert(SurveyEscrow.WrongActor.selector);
        escrow.release(ID, PROOF);
        vm.expectRevert(SurveyEscrow.WrongSeals.selector);
        vm.prank(VERIFIER);
        escrow.release(ID, keccak256("ridge"));
        require(token.balanceOf(address(escrow)) == AMOUNT);
        vm.prank(VERIFIER);
        escrow.release(ID, PROOF);
        require(token.balanceOf(COURIER) == AMOUNT);
        require(token.balanceOf(address(escrow)) == 0);
        vm.expectRevert(SurveyEscrow.InvalidJob.selector);
        vm.prank(VERIFIER);
        escrow.release(ID, PROOF);
    }

    function testExpiryAllowsPayerRefundExactlyOnce() public {
        vm.expectRevert(SurveyEscrow.WrongTime.selector);
        escrow.refund(ID);
        vm.warp(expires);
        vm.expectRevert(SurveyEscrow.WrongTime.selector);
        vm.prank(VERIFIER);
        escrow.release(ID, PROOF);
        vm.expectRevert(SurveyEscrow.WrongActor.selector);
        vm.prank(COURIER);
        escrow.refund(ID);
        escrow.refund(ID);
        require(token.balanceOf(address(this)) == token.totalSupply());
        vm.expectRevert(SurveyEscrow.InvalidJob.selector);
        escrow.refund(ID);
    }

    function testDuplicateFundingIsDenied() public {
        vm.expectRevert(SurveyEscrow.InvalidJob.selector);
        escrow.fund(ID, COURIER, VERIFIER, AMOUNT, expires, PROOF);
        require(token.balanceOf(address(escrow)) == AMOUNT);
    }
}
