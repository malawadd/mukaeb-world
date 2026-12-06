// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {TownReserveHook} from "./TownReserveHook.sol";
import {BankPoolKey, BankLiquidity, BankDefaults, IBankManager, IBankCoin} from "./BankPool.sol";

contract TownBankTreasury {
    IBankManager public immutable manager;
    address public immutable owner;
    address public immutable currency0;
    address public immutable currency1;
    address public hook;
    uint128 public position;

    constructor(IBankManager manager_, address owner_, address currency0_, address currency1_) {
        require(address(manager_).code.length > 0 && owner_ != address(0) && currency0_ != address(0) && currency0_ < currency1_, "invalid bank");
        manager = manager_;
        owner = owner_;
        currency0 = currency0_;
        currency1 = currency1_;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "only treasury owner");
        _;
    }

    function launch(address hook_, uint128 liquidity, uint128 max0, uint128 max1) external onlyOwner {
        require(hook == address(0) && liquidity != 0, "already launched");
        BankPoolKey memory key = BankPoolKey(currency0, currency1, BankDefaults.FEE, BankDefaults.SPACING, hook_);
        TownReserveHook policy = TownReserveHook(hook_);
        require(policy.treasury() == address(this) && policy.poolId() == keccak256(abi.encode(key)), "wrong hook");
        hook = hook_;
        manager.initialize(key, BankDefaults.INITIAL_PRICE);
        _modify(int256(uint256(liquidity)), max0, max1);
    }

    function add(uint128 liquidity, uint128 max0, uint128 max1) external onlyOwner {
        require(hook != address(0) && liquidity != 0, "invalid deposit");
        _modify(int256(uint256(liquidity)), max0, max1);
    }

    function remove(uint128 liquidity, uint128 min0, uint128 min1) external onlyOwner {
        require(liquidity != 0 && position >= liquidity, "invalid withdrawal");
        _modify(-int256(uint256(liquidity)), min0, min1);
    }

    function sweep(address token) external onlyOwner {
        require(token == currency0 || token == currency1, "invalid currency");
        IBankCoin coin = IBankCoin(token);
        require(coin.transfer(owner, coin.balanceOf(address(this))), "recovery failed");
    }

    function unlockCallback(bytes calldata data) external returns (bytes memory) {
        require(msg.sender == address(manager), "only pool manager");
        (int256 liquidity, uint128 limit0, uint128 limit1) = abi.decode(data, (int256, uint128, uint128));
        BankPoolKey memory key = BankPoolKey(currency0, currency1, BankDefaults.FEE, BankDefaults.SPACING, hook);
        (int256 delta,) = manager.modifyLiquidity(key, BankLiquidity(BankDefaults.LOWER, BankDefaults.UPPER, liquidity, 0), "");
        _settle(currency0, BankDefaults.amount0(delta), limit0, liquidity > 0);
        _settle(currency1, BankDefaults.amount1(delta), limit1, liquidity > 0);
        return "";
    }

    function _modify(int256 liquidity, uint128 limit0, uint128 limit1) private {
        int256 next = int256(uint256(position)) + liquidity;
        require(next >= 0 && next <= type(int128).max, "invalid position");
        position = uint128(uint256(next));
        manager.unlock(abi.encode(liquidity, limit0, limit1));
    }

    function _settle(address coin, int128 delta, uint128 limit, bool adding) private {
        if (delta < 0) {
            uint256 owed = uint256(-int256(delta));
            require(adding && owed <= limit, "maximum debit");
            manager.sync(coin);
            require(IBankCoin(coin).transfer(address(manager), owed), "deposit failed");
            require(manager.settle() == owed, "settlement mismatch");
        } else {
            uint128 credit = uint128(delta);
            require(adding || credit >= limit, "minimum credit");
            if (credit > 0) manager.take(coin, address(this), credit);
        }
    }
}
