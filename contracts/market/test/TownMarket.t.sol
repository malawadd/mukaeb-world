// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {TownCurrency} from "../src/TownCurrency.sol";
import {MarketCheckout} from "../src/MarketCheckout.sol";
import {TownReserveHook} from "../src/TownReserveHook.sol";
import {ReserveHookFactory} from "../src/ReserveHookFactory.sol";
import {BankPoolKey, BankLiquidity, BankSwap, IBankManager} from "../src/BankPool.sol";

interface VmMarket {
    function addr(uint256 key) external returns (address);
    function sign(uint256 key, bytes32 digest) external returns (uint8, bytes32, bytes32);
    function prank(address sender) external;
    function warp(uint256 timestamp) external;
}

contract CallbackManager {
    uint256 internal fees;

    function protocolFeesAccrued(address) external view returns (uint256) { return fees; }

    function swap(TownReserveHook hook, BankPoolKey calldata pool, int128 reserveDelta, uint256 fee) external {
        BankSwap memory parameters = BankSwap(true, -1, 0);
        hook.beforeSwap(msg.sender, pool, parameters, "");
        fees += fee;
        hook.afterSwap(msg.sender, pool, parameters, int256(reserveDelta), "");
    }

    function checkTreasury(TownReserveHook hook, BankPoolKey calldata pool, address caller) external view {
        hook.beforeRemoveLiquidity(caller, pool, BankLiquidity(0, 0, 0, 0), "");
    }
}

contract TownMarketTest {
    VmMarket private constant vm = VmMarket(address(uint160(uint256(keccak256("hevm cheat code")))));
    uint256 private constant SIGNER = 577;
    address private constant BUYER = address(0xB1);
    address private constant SELLER = address(0xB2);
    TownCurrency private wind;
    TownCurrency private glass;
    MarketCheckout private checkout;
    TownReserveHook private hook;
    BankPoolKey private pool;
    CallbackManager private manager;

    function setUp() public {
        wind = new TownCurrency("Windscar Marks", "WIND", 2_000_000_000, BUYER);
        glass = new TownCurrency("Glasswind Seals", "GLASS", 2_000_000_000, BUYER);
        checkout = new MarketCheckout(vm.addr(SIGNER), address(wind), address(glass));
        vm.prank(BUYER);
        glass.approve(address(checkout), 6_000_000);
    }

    function testCheckoutPaysSellerExactlyOnce() public {
        MarketCheckout.Offer memory offer = _offer();
        bytes memory sig = _sign(offer);
        vm.prank(BUYER);
        checkout.buy(offer, sig);
        require(glass.balanceOf(SELLER) == offer.amount && checkout.paid(offer.orderId), "sale not settled");
        vm.prank(BUYER);
        (bool duplicate,) = address(checkout).call(abi.encodeCall(checkout.buy, (offer, sig)));
        require(!duplicate && glass.balanceOf(SELLER) == offer.amount, "duplicate payment");
        require(glass.totalSupply() == 2_000_000_000, "supply changed");
    }

    function testCheckoutEnforcesBuyerDeadlineAndSignedAmount() public {
        MarketCheckout.Offer memory offer = _offer();
        bytes memory sig = _sign(offer);
        (bool wrongBuyer,) = address(checkout).call(abi.encodeCall(checkout.buy, (offer, sig)));
        require(!wrongBuyer, "wrong buyer accepted");
        offer.amount++;
        vm.prank(BUYER);
        (bool changedAmount,) = address(checkout).call(abi.encodeCall(checkout.buy, (offer, sig)));
        require(!changedAmount, "unsigned amount accepted");
        offer.amount--;
        vm.warp(offer.deadline + 1);
        vm.prank(BUYER);
        (bool expired,) = address(checkout).call(abi.encodeCall(checkout.buy, (offer, sig)));
        require(!expired && !checkout.paid(offer.orderId), "expired offer accepted");
    }

    function testReserveRejectsNetOutflowAndAllowsCredit() public {
        _guard();
        manager.swap(hook, pool, 90, 0);
        (bool overCap,) = address(manager).call(abi.encodeCall(manager.swap, (hook, pool, 11, 0)));
        require(!overCap && hook.netOutflow() == 90, "reserve cap not enforced");
        manager.swap(hook, pool, -20, 2);
        require(hook.netOutflow() == 72, "protocol fees inflated credit");
        manager.swap(hook, pool, 28, 0);
        require(hook.netOutflow() == 100, "expected full reserve use");
    }

    function testPauseBlocksSwapsButKeepsTreasuryRecovery() public {
        _guard();
        vm.prank(BUYER);
        (bool stranger,) = address(hook).call(abi.encodeCall(hook.setPaused, (true)));
        require(!stranger, "wrong owner paused bank");
        hook.setPaused(true);
        (bool swapped,) = address(manager).call(abi.encodeCall(manager.swap, (hook, pool, 1, 0)));
        require(!swapped, "paused swap accepted");
        manager.checkTreasury(hook, pool, address(this));
        (bool wrongTreasury,) = address(manager).call(abi.encodeCall(manager.checkTreasury, (hook, pool, BUYER)));
        require(!wrongTreasury, "wrong treasury accepted");
    }

    function _offer() private view returns (MarketCheckout.Offer memory) {
        return MarketCheckout.Offer(keccak256("shelter-filter"), BUYER, SELLER, address(glass), 5_000_000, uint64(block.timestamp + 60));
    }

    function _sign(MarketCheckout.Offer memory offer) private returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(SIGNER, checkout.offerDigest(offer));
        return abi.encodePacked(r, s, v);
    }

    function _guard() private {
        manager = new CallbackManager();
        ReserveHookFactory factory = new ReserveHookFactory();
        address a = address(0xC1);
        address b = address(0xC2);
        bytes32 hash = keccak256(abi.encodePacked(type(TownReserveHook).creationCode,
            abi.encode(address(manager), address(this), address(this), a, b, b, uint128(100))));
        for (uint256 nonce; nonce < 1_000_000; nonce++) {
            bytes32 salt = keccak256(abi.encode(address(this), bytes32(nonce)));
            uint160 predicted = uint160(uint256(keccak256(abi.encodePacked(bytes1(0xff), address(factory), salt, hash))));
            if (predicted & 0x3fff != 0x2ac0) continue;
            hook = TownReserveHook(factory.deploy(bytes32(nonce), IBankManager(address(manager)), address(this), a, b, b, 100));
            require(address(hook) == address(predicted), "wrong hook address");
            pool = BankPoolKey(a, b, 3000, 60, address(hook));
            return;
        }
        revert("no hook salt");
    }
}
