// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {GuildCoin, IGuildCoin} from "./GuildCoin.sol";
import {ShopVault} from "./ShopVault.sol";

interface ILegacyGuild {
    function PITCH_COUNT() external view returns (uint8);
    function operator() external view returns (address);
    function treasury() external view returns (address);
    function wind() external view returns (address);
    function glass() external view returns (address);
    function ownerLicense(address owner) external view returns (bytes32);
    function labelLicense(bytes32 label) external view returns (bytes32);
    // The first ABI word of the historic license tuple is the immutable owner.
    function licenses(bytes32 id) external view returns (address);
}

contract GuildRegistrar {
    using GuildCoin for IGuildCoin;

    error InvalidConfiguration();
    error Unauthorized();
    error UnavailablePitch();
    error InvalidLicense();

    enum Status {
        Unknown,
        Pending,
        Active,
        Refunded
    }

    struct License {
        address owner;
        address vault;
        address agent;
        bytes32 label;
        uint128 fee;
        uint64 refundAfter;
        uint16 pitch;
        Status status;
        bytes32 ensProof;
    }

    uint128 public constant LICENSE_FEE = 10_000_000;
    uint16 public constant PITCH_COUNT = 65_532;
    address public immutable operator;
    address public immutable treasury;
    address public immutable wind;
    address public immutable glass;
    ILegacyGuild public immutable predecessor;
    mapping(bytes32 => License) public licenses;
    mapping(uint16 => bytes32) public pitchLicense;
    mapping(address => bytes32) public ownerLicense;
    mapping(bytes32 => bytes32) public labelLicense;

    event LicenseStarted(
        bytes32 indexed id,
        address indexed owner,
        address indexed vault,
        uint16 pitch,
        bytes32 label,
        address agent,
        uint64 refundAfter,
        uint128 fee
    );
    event LicenseFinalized(bytes32 indexed id, address indexed vault, bytes32 ensProof);
    event LicenseRefunded(bytes32 indexed id, address indexed owner, uint128 fee);

    modifier onlyOperator() {
        if (msg.sender != operator) revert Unauthorized();
        _;
    }

    constructor(address operator_, address treasury_, address wind_, address glass_, ILegacyGuild predecessor_) {
        if (
            block.chainid != 11155111 || operator_ == address(0) || treasury_ == address(0) || wind_.code.length == 0
                || glass_.code.length == 0 || wind_ == glass_
        ) revert InvalidConfiguration();
        if (address(predecessor_) != address(0) && (
            predecessor_.PITCH_COUNT() != 6 || predecessor_.operator() != operator_ || predecessor_.treasury() != treasury_
                || predecessor_.wind() != wind_ || predecessor_.glass() != glass_
        )) revert InvalidConfiguration();
        predecessor = predecessor_;
        operator = operator_;
        treasury = treasury_;
        wind = wind_;
        glass = glass_;
    }

    function buyLicense(bytes32 licenseId, uint16 pitch, bytes32 label, address agent, uint64 validUntil) external {
        if (block.timestamp > validUntil) revert InvalidLicense();
        _start(licenseId, pitch, label, msg.sender, agent, LICENSE_FEE);
        IGuildCoin(glass).receiveExact(msg.sender, LICENSE_FEE);
    }

    function beginMigration(bytes32 licenseId, uint16 pitch, bytes32 label, address owner, address agent)
        external
        onlyOperator
    {
        _start(licenseId, pitch, label, owner, agent, 0);
    }

    function finalizeLicense(bytes32 licenseId, bytes32 ensProof) external onlyOperator {
        License storage license = licenses[licenseId];
        if (license.status != Status.Pending || block.timestamp >= license.refundAfter || ensProof == bytes32(0)) {
            revert InvalidLicense();
        }
        _checkPredecessor(licenseId, license.pitch, license.label, license.owner);
        license.status = Status.Active;
        license.ensProof = ensProof;
        ShopVault(license.vault).activate();
        if (license.fee != 0) IGuildCoin(glass).sendExact(treasury, license.fee);
        emit LicenseFinalized(licenseId, license.vault, ensProof);
    }

    function refundLicense(bytes32 licenseId) external {
        License storage license = licenses[licenseId];
        if (license.status != Status.Pending || block.timestamp < license.refundAfter) revert InvalidLicense();
        license.status = Status.Refunded;
        delete pitchLicense[license.pitch];
        delete ownerLicense[license.owner];
        delete labelLicense[license.label];
        if (license.fee != 0) IGuildCoin(glass).sendExact(license.owner, license.fee);
        emit LicenseRefunded(licenseId, license.owner, license.fee);
    }

    function _start(bytes32 licenseId, uint16 pitch, bytes32 label, address owner, address agent, uint128 fee) private {
        if (
            licenseId == bytes32(0) || label == bytes32(0) || licenses[licenseId].status != Status.Unknown
                || owner == address(0)
        ) revert InvalidLicense();
        if (
            pitch == 0 || pitch > PITCH_COUNT || pitchLicense[pitch] != bytes32(0) || ownerLicense[owner] != bytes32(0)
                || labelLicense[label] != bytes32(0)
        ) revert UnavailablePitch();
        _checkPredecessor(licenseId, pitch, label, owner);
        address vault = address(new ShopVault(owner, agent, operator, wind, glass));
        uint64 refundAfter = uint64(block.timestamp + 24 hours);
        licenses[licenseId] = License(owner, vault, agent, label, fee, refundAfter, pitch, Status.Pending, bytes32(0));
        pitchLicense[pitch] = licenseId;
        ownerLicense[owner] = licenseId;
        labelLicense[label] = licenseId;
        emit LicenseStarted(licenseId, owner, vault, pitch, label, agent, refundAfter, fee);
    }

    function _checkPredecessor(bytes32 id, uint16 pitch, bytes32 label, address owner) private view {
        if (address(predecessor) == address(0)) return;
        if (pitch <= 6 || predecessor.ownerLicense(owner) != 0 || predecessor.labelLicense(label) != 0
            || predecessor.licenses(id) != address(0)) revert UnavailablePitch();
    }
}
