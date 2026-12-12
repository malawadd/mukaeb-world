// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {GuildRegistrar, ILegacyGuild} from "../src/GuildRegistrar.sol";
import {ShopVault} from "../src/ShopVault.sol";
import {TownCurrency} from "../src/TownCurrency.sol";

interface VmRegistrar {
    function chainId(uint256 chain) external;
    function expectRevert(bytes4 reason) external;
    function prank(address sender) external;
    function warp(uint256 timestamp) external;
}

contract GuildRegistrarTest {
    VmRegistrar private constant vm = VmRegistrar(address(uint160(uint256(keccak256("hevm cheat code")))));
    address private constant OWNER = address(0x101);
    address private constant TREASURY = address(0x102);
    address private constant AGENT = address(0x103);
    address private constant OTHER_OWNER = address(0x104);
    bytes32 private constant ID = keccak256("license-oasis-basket");
    bytes32 private constant LABEL = keccak256("oasis-basket");
    bytes32 private constant PROOF = keccak256("verified ENS records");
    uint128 private constant FEE = 10_000_000;
    TownCurrency private wind;
    TownCurrency private glass;
    GuildRegistrar private registrar;

    function setUp() public {
        vm.chainId(11155111);
        vm.warp(1000);
        wind = new TownCurrency("Windscar Marks", "WIND", 100_000_000, address(this));
        glass = new TownCurrency("Glasswind Seals", "GLASS", 100_000_000, address(this));
        registrar = new GuildRegistrar(address(this), TREASURY, address(wind), address(glass), ILegacyGuild(address(0)));
        _fund(OWNER);
        _fund(OTHER_OWNER);
    }

    function testLicenseHoldsFeeAndUnlocksVaultOnlyAfterProof() public {
        _buy();
        require(glass.balanceOf(address(registrar)) == FEE && glass.balanceOf(TREASURY) == 0, "fee not escrowed");
        (
            address owner,
            address vault,
            address agent,
            bytes32 label,
            uint128 fee,
            uint64 refundAfter,
            uint16 pitch,
            GuildRegistrar.Status status,
            bytes32 proof
        ) = registrar.licenses(ID);
        require(owner == OWNER && agent == AGENT && label == LABEL && fee == FEE && pitch == 1, "incorrect license");
        require(status == GuildRegistrar.Status.Pending && proof == bytes32(0), "released prematurely");
        require(refundAfter == block.timestamp + 24 hours && !ShopVault(vault).active(), "bad pending vault");
        vm.prank(AGENT);
        vm.expectRevert(ShopVault.Unauthorized.selector);
        ShopVault(vault).activate();
        vm.prank(OWNER);
        vm.expectRevert(GuildRegistrar.Unauthorized.selector);
        registrar.finalizeLicense(ID, PROOF);
        vm.expectRevert(GuildRegistrar.InvalidLicense.selector);
        registrar.finalizeLicense(ID, bytes32(0));
        registrar.finalizeLicense(ID, PROOF);
        (,,,,,,, status, proof) = registrar.licenses(ID);
        require(status == GuildRegistrar.Status.Active && proof == PROOF && ShopVault(vault).active(), "not activated");
        require(glass.balanceOf(TREASURY) == FEE && glass.balanceOf(address(registrar)) == 0, "fee not released");
        vm.expectRevert(GuildRegistrar.InvalidLicense.selector);
        registrar.finalizeLicense(ID, PROOF);
        vm.warp(refundAfter);
        vm.expectRevert(GuildRegistrar.InvalidLicense.selector);
        registrar.refundLicense(ID);
    }

    function testRefundReleasesPitchAndLabelWithoutChargingASecondFee() public {
        _buy();
        vm.expectRevert(GuildRegistrar.InvalidLicense.selector);
        registrar.refundLicense(ID);
        vm.warp(block.timestamp + 24 hours);
        vm.expectRevert(GuildRegistrar.InvalidLicense.selector);
        registrar.finalizeLicense(ID, PROOF);
        vm.prank(OTHER_OWNER);
        registrar.refundLicense(ID);
        require(glass.balanceOf(OWNER) == 20_000_000, "refund went to caller");
        require(registrar.ownerLicense(OWNER) == 0 && registrar.pitchLicense(1) == 0, "pitch remains locked");
        require(registrar.labelLicense(LABEL) == 0 && glass.balanceOf(TREASURY) == 0, "name remains locked");
        vm.prank(OWNER);
        vm.expectRevert(GuildRegistrar.InvalidLicense.selector);
        registrar.buyLicense(ID, 1, LABEL, AGENT, type(uint64).max);
        bytes32 retryId = keccak256("second reservation for oasis basket");
        vm.prank(OWNER);
        registrar.buyLicense(retryId, 1, LABEL, AGENT, type(uint64).max);
        require(registrar.ownerLicense(OWNER) == retryId && glass.balanceOf(OWNER) == FEE, "retry was not reserved");
    }

    function testLicenseRejectsCompetingOwnerLabelAndPitch() public {
        _buy();
        bytes32 otherId = keccak256("license-shadow-market");
        bytes32 otherLabel = keccak256("shadow-market");
        vm.prank(OTHER_OWNER);
        vm.expectRevert(GuildRegistrar.UnavailablePitch.selector);
        registrar.buyLicense(otherId, 1, otherLabel, AGENT, type(uint64).max);
        vm.prank(OTHER_OWNER);
        vm.expectRevert(GuildRegistrar.UnavailablePitch.selector);
        registrar.buyLicense(otherId, 2, LABEL, AGENT, type(uint64).max);
        vm.prank(OWNER);
        vm.expectRevert(GuildRegistrar.UnavailablePitch.selector);
        registrar.buyLicense(otherId, 2, otherLabel, AGENT, type(uint64).max);
        vm.prank(OTHER_OWNER);
        vm.expectRevert(GuildRegistrar.UnavailablePitch.selector);
        registrar.buyLicense(otherId, type(uint16).max, otherLabel, AGENT, type(uint64).max);
        require(glass.balanceOf(address(registrar)) == FEE && glass.balanceOf(OTHER_OWNER) == 20_000_000, "extra fee");
    }

    function testMigrateExistingOwnerWithoutLicenseFee() public {
        vm.prank(OTHER_OWNER);
        vm.expectRevert(GuildRegistrar.Unauthorized.selector);
        registrar.beginMigration(ID, 6, LABEL, OWNER, AGENT);
        registrar.beginMigration(ID, 6, LABEL, OWNER, AGENT);
        registrar.finalizeLicense(ID, PROOF);
        require(registrar.ownerLicense(OWNER) == ID && registrar.pitchLicense(6) == ID, "stall missing");
        require(glass.balanceOf(OWNER) == 20_000_000 && glass.balanceOf(TREASURY) == 0, "migration charged fee");
    }

    function testWardPitchesDoNotAliasTheOriginalCourtyard() public {
        _buy();
        bytes32 next = keccak256("ward-forty-three");
        vm.prank(OTHER_OWNER);
        registrar.buyLicense(next, 257, keccak256("pottery trader"), AGENT, type(uint64).max);
        registrar.finalizeLicense(next, PROOF);
        require(registrar.pitchLicense(257) == next && registrar.pitchLicense(1) == ID, "ward collision");
        require(registrar.ownerLicense(OTHER_OWNER) == next && registrar.ownerLicense(OWNER) == ID, "lost owner");
    }

    function testMainnetDeploymentRejected() public {
        vm.chainId(1);
        vm.expectRevert(GuildRegistrar.InvalidConfiguration.selector);
        new GuildRegistrar(address(this), TREASURY, address(wind), address(glass), ILegacyGuild(address(0)));
    }

    function testExpiredWalletTicketCannotTakeAReleasedPitch() public {
        vm.prank(OWNER);
        vm.expectRevert(GuildRegistrar.InvalidLicense.selector);
        registrar.buyLicense(ID, 1, LABEL, AGENT, uint64(block.timestamp - 1));
        require(registrar.pitchLicense(1) == bytes32(0), "expired ticket locked pitch");
    }

    function _fund(address owner) private {
        glass.transfer(owner, 20_000_000);
        vm.prank(owner);
        glass.approve(address(registrar), 20_000_000);
    }

    function _buy() private {
        vm.prank(OWNER);
        registrar.buyLicense(ID, 1, LABEL, AGENT, uint64(block.timestamp));
    }
}
