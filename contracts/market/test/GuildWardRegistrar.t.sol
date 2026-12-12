// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {GuildRegistrar, ILegacyGuild} from "../src/GuildRegistrar.sol";
import {TownCurrency} from "../src/TownCurrency.sol";

interface VmWard {
    function chainId(uint256) external;
    function expectRevert(bytes4) external;
    function prank(address) external;
}

contract HistoricRegistry {
    uint8 public constant PITCH_COUNT = 6;
    address public operator;
    address public treasury;
    address public wind;
    address public glass;
    mapping(bytes32 => address) public licenses;
    mapping(bytes32 => bytes32) public labelLicense;
    mapping(address => bytes32) public ownerLicense;

    constructor(address w, address g) { operator = msg.sender; treasury = msg.sender; wind = w; glass = g; }
    function claim(bytes32 id, bytes32 label, address owner) external {
        licenses[id] = owner;
        ownerLicense[owner] = id;
        labelLicense[label] = id;
    }
}

contract GuildWardRegistrarTest {
    VmWard private constant vm = VmWard(address(uint160(uint256(keccak256("hevm cheat code")))));
    address private constant OWNER = address(0x721);
    address private constant CLERK = address(0x722);
    address private constant OTHER = address(0x723);
    bytes32 private constant ID = keccak256("license");
    bytes32 private constant LABEL = keccak256("pottery");
    bytes32 private constant OTHER_ID = keccak256("later");
    bytes32 private constant OTHER_LABEL = keccak256("weaver");
    HistoricRegistry private old;
    GuildRegistrar private wards;
    TownCurrency private glass;

    function setUp() public {
        vm.chainId(11155111);
        TownCurrency wind = new TownCurrency("Wind", "WIND", 100_000_000, address(this));
        glass = new TownCurrency("Glass", "GLASS", 100_000_000, address(this));
        old = new HistoricRegistry(address(wind), address(glass));
        wards = new GuildRegistrar(address(this), address(this), address(wind), address(glass), ILegacyGuild(address(old)));
        glass.transfer(OWNER, 10_000_000);
        vm.prank(OWNER);
        glass.approve(address(wards), 10_000_000);
    }

    function testExpansionRejectsDirectHistoricPitchWalletLabelOrId() public {
        vm.prank(OWNER);
        vm.expectRevert(GuildRegistrar.UnavailablePitch.selector);
        wards.buyLicense(ID, 6, LABEL, CLERK, type(uint64).max);
        old.claim(OTHER_ID, OTHER_LABEL, OTHER);
        vm.expectRevert(GuildRegistrar.UnavailablePitch.selector);
        wards.beginMigration(ID, 257, LABEL, OTHER, CLERK);
        vm.expectRevert(GuildRegistrar.UnavailablePitch.selector);
        wards.beginMigration(ID, 257, OTHER_LABEL, OWNER, CLERK);
        vm.expectRevert(GuildRegistrar.UnavailablePitch.selector);
        wards.beginMigration(OTHER_ID, 257, LABEL, OWNER, CLERK);
        vm.prank(OWNER);
        wards.buyLicense(ID, 257, LABEL, CLERK, type(uint64).max);
        require(wards.pitchLicense(257) == ID, "missing expanded pitch");
    }

    function testOlderClaimDuringEscrowBlocksNewFinalization() public {
        vm.prank(OWNER);
        wards.buyLicense(ID, 257, LABEL, CLERK, type(uint64).max);
        old.claim(OTHER_ID, OTHER_LABEL, OWNER);
        vm.expectRevert(GuildRegistrar.UnavailablePitch.selector);
        wards.finalizeLicense(ID, keccak256("proof"));
    }
}
