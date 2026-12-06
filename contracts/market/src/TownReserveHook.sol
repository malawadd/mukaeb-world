// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {BankPoolKey, BankLiquidity, BankSwap, BankDefaults, IBankManager} from "./BankPool.sol";

/// @notice Bounds this pool's cumulative net Glasswind Seal outflow. Liquidity and rate can still change.
contract TownReserveHook {
    uint160 public constant FLAGS = 0x2ac0;
    IBankManager public immutable manager;
    address public immutable owner;
    address public immutable treasury;
    address public immutable reserveCurrency;
    bytes32 public immutable poolId;
    bool public paused;
    uint128 public cap;
    int256 public netOutflow;
    uint256 private feesBefore;
    bool private swapping;

    error Unauthorized();
    error BankPaused();
    error ReserveExceeded();
    event ReserveUpdated(bytes32 indexed poolId, int256 netOutflow, uint128 cap);
    event PauseUpdated(bool paused);

    constructor(IBankManager manager_, address owner_, address treasury_, address currency0, address currency1, address reserve_, uint128 cap_) {
        require(address(manager_).code.length > 0 && owner_ != address(0) && treasury_.code.length > 0, "invalid bank");
        require(currency0 != address(0) && currency0 < currency1 && (reserve_ == currency0 || reserve_ == currency1), "invalid currency");
        require(uint160(address(this)) & 0x3fff == FLAGS, "invalid hook address");
        manager = manager_;
        owner = owner_;
        treasury = treasury_;
        reserveCurrency = reserve_;
        cap = cap_;
        poolId = keccak256(abi.encode(BankPoolKey(currency0, currency1, BankDefaults.FEE, BankDefaults.SPACING, address(this))));
    }

    function setPaused(bool value) external {
        if (msg.sender != owner) revert Unauthorized();
        paused = value;
        emit PauseUpdated(value);
    }

    function setCap(uint128 value) external {
        if (msg.sender != owner) revert Unauthorized();
        if (netOutflow > int256(uint256(value))) revert ReserveExceeded();
        cap = value;
        emit ReserveUpdated(poolId, netOutflow, value);
    }

    function beforeInitialize(address caller, BankPoolKey calldata key, uint160) external view returns (bytes4) {
        _onlyPool(key);
        if (caller != treasury) revert Unauthorized();
        return this.beforeInitialize.selector;
    }

    function beforeAddLiquidity(address caller, BankPoolKey calldata key, BankLiquidity calldata, bytes calldata)
        external view returns (bytes4)
    {
        _onlyPool(key);
        if (caller != treasury) revert Unauthorized();
        if (paused) revert BankPaused();
        return this.beforeAddLiquidity.selector;
    }

    function beforeRemoveLiquidity(address caller, BankPoolKey calldata key, BankLiquidity calldata, bytes calldata)
        external view returns (bytes4)
    {
        _onlyPool(key);
        if (caller != treasury) revert Unauthorized();
        return this.beforeRemoveLiquidity.selector;
    }

    function beforeSwap(address, BankPoolKey calldata key, BankSwap calldata, bytes calldata)
        external returns (bytes4, int256, uint24)
    {
        _onlyPool(key);
        if (paused || swapping) revert BankPaused();
        swapping = true;
        feesBefore = manager.protocolFeesAccrued(reserveCurrency);
        return (this.beforeSwap.selector, 0, 0);
    }

    function afterSwap(address, BankPoolKey calldata key, BankSwap calldata, int256 delta, bytes calldata)
        external returns (bytes4, int128)
    {
        _onlyPool(key);
        if (!swapping) revert Unauthorized();
        int256 reserveDelta = reserveCurrency == key.currency0 ? BankDefaults.amount0(delta) : BankDefaults.amount1(delta);
        uint256 fee = manager.protocolFeesAccrued(reserveCurrency) - feesBefore;
        int256 next = netOutflow + reserveDelta + int256(fee);
        if (next > int256(uint256(cap))) revert ReserveExceeded();
        netOutflow = next;
        swapping = false;
        emit ReserveUpdated(poolId, next, cap);
        return (this.afterSwap.selector, 0);
    }

    function _onlyPool(BankPoolKey calldata key) private view {
        if (msg.sender != address(manager) || keccak256(abi.encode(key)) != poolId) revert Unauthorized();
    }
}
