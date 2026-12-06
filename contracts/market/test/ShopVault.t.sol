// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {MarketCheckout} from "../src/MarketCheckout.sol";
import {ShopVault} from "../src/ShopVault.sol";
import {TownCurrency} from "../src/TownCurrency.sol";

interface VmShopVault {
    function addr(uint256 key) external returns (address);
    function chainId(uint256 chain) external;
    function expectRevert(bytes4 reason) external;
    function prank(address sender) external;
    function sign(uint256 key, bytes32 digest) external returns (uint8, bytes32, bytes32);
    function warp(uint256 timestamp) external;
}

contract ShopVaultTest {
    VmShopVault private constant vm = VmShopVault(address(uint160(uint256(keccak256("hevm cheat code")))));
    uint256 private constant CHECKOUT_KEY = 1234;
    address private constant OWNER = address(0x201);
    address private constant AGENT = address(0x202);
    address private constant SELLER = address(0x203);
    address private constant BUYER = address(0x204);
    bytes32 private constant ORE = keccak256("copper-ore");
    bytes32 private constant HIDE = keccak256("rough-hide");
    bytes32 private constant BID = keccak256("request ore");
    bytes32 private constant FILL = keccak256("delivered four ore");
    uint64 private constant DEADLINE = 2000;
    TownCurrency private wind;
    TownCurrency private glass;
    ShopVault private vault;

    function setUp() public {
        vm.chainId(11155111);
        vm.warp(1000);
        wind = new TownCurrency("Windscar Marks", "WIND", 2_000_000_000, address(this));
        glass = new TownCurrency("Glasswind Seals", "GLASS", 2_000_000_000, address(this));
        vault = new ShopVault(OWNER, AGENT, address(this), address(wind), address(glass));
        vault.activate();
        glass.transfer(OWNER, 500_000_000);
        vm.prank(OWNER);
        glass.approve(address(vault), 500_000_000);
        vm.prank(OWNER);
        vault.fund(address(glass), 500_000_000);
        _configure(100_000_000, 10_000_000, false);
    }

    function testPartialBidPaysSellerAndAllowsRecoveryOfUnusedReserve() public {
        _bid(BID, 10, 10_000_000);
        require(vault.availableBalance(address(glass)) == 400_000_000, "funds not reserved");
        vm.prank(OWNER);
        vm.expectRevert(ShopVault.InsufficientFunds.selector);
        vault.withdraw(address(glass), 400_000_001);
        fillFour();
        vm.expectRevert(ShopVault.InvalidBid.selector);
        fillFour();
        require(glass.balanceOf(SELLER) == 40_000_000 && vault.paid(FILL), "wrong payment");
        (,, uint32 remaining,,) = vault.bids(BID);
        require(remaining == 6 && vault.reserved(address(glass)) == 60_000_000, "wrong remainder");
        vm.prank(OWNER);
        vault.cancelBid(BID);
        require(vault.availableAllowance(address(glass)) == 60_000_000, "spent portion still needed");
        vm.prank(OWNER);
        vault.withdraw(address(glass), 460_000_000);
        require(
            glass.balanceOf(OWNER) == 460_000_000 && glass.balanceOf(address(vault)) == 0, "unused funds not returned"
        );
        vm.prank(AGENT);
        vm.expectRevert(ShopVault.InvalidBid.selector);
        vault.reserveBid(BID, ORE, address(glass), 1, 1, DEADLINE);
    }

    function testMandateEditsNeverResetSpentFundsOrPreserveOldPriceRules() public {
        vm.prank(OWNER);
        vault.setItemLimit(address(glass), HIDE, 5_000_000);
        require(vault.itemLimits(address(glass), HIDE) == 5_000_000, "original rule missing");
        _bid(BID, 8, 10_000_000);
        fillFour();
        _configure(100_000_000, 5_000_000, false);
        require(vault.availableAllowance(address(glass)) == 20_000_000, "existing commitment missing");
        require(
            vault.itemLimits(address(glass), HIDE) == 0 && vault.itemLimits(address(glass), ORE) == 5_000_000,
            "stale rule"
        );
        vm.prank(AGENT);
        vm.expectRevert(ShopVault.InsufficientFunds.selector);
        vault.reserveBid(keccak256("excess"), ORE, address(glass), 5, 5_000_000, DEADLINE);
        vm.prank(AGENT);
        vm.expectRevert(ShopVault.InvalidBid.selector);
        vault.reserveBid(keccak256("old price"), ORE, address(glass), 1, 10_000_000, DEADLINE);
        _bid(keccak256("remainder"), 4, 5_000_000);
        require(vault.availableAllowance(address(glass)) == 0, "limit still available");
    }

    function testExpiryAllowsAnyoneToReleaseAndPreventsLatePayment() public {
        _bid(BID, 4, 10_000_000);
        vm.prank(SELLER);
        vm.expectRevert(ShopVault.Unauthorized.selector);
        vault.cancelBid(BID);
        vm.warp(DEADLINE);
        vm.expectRevert(ShopVault.InvalidBid.selector);
        fillFour();
        vm.prank(SELLER);
        vault.cancelBid(BID);
        require(vault.availableBalance(address(glass)) == 500_000_000 && !vault.paid(FILL), "expiry payment");
    }

    function testPauseAndSeparateAgentRoles() public {
        _bid(BID, 4, 10_000_000);
        vm.prank(AGENT);
        vm.expectRevert(ShopVault.Unauthorized.selector);
        fillFour();
        vm.prank(AGENT);
        vm.expectRevert(ShopVault.Unauthorized.selector);
        vault.withdraw(address(glass), 1);
        vm.prank(AGENT);
        vm.expectRevert(ShopVault.Unauthorized.selector);
        vault.setPaused(false);
        vm.prank(OWNER);
        vault.setPaused(true);
        vm.expectRevert(ShopVault.TradeUnavailable.selector);
        fillFour();
        vm.prank(AGENT);
        vm.expectRevert(ShopVault.TradeUnavailable.selector);
        vault.reserveBid(keccak256("paused order"), ORE, address(glass), 1, 1, DEADLINE);
        vm.prank(OWNER);
        vault.setAgent(SELLER);
        require(vault.paused() && vault.agent() == SELLER, "new agent was not paused");
        vm.prank(AGENT);
        vm.expectRevert(ShopVault.Unauthorized.selector);
        vault.cancelBid(BID);
        vm.prank(OWNER);
        vault.cancelBid(BID);
        require(vault.reserved(address(glass)) == 0, "owner could not cancel");
    }

    function testPerFillCapAndTwoSeparateCurrencyMandates() public {
        ShopVault.CurrencyPolicy[] memory policies = new ShopVault.CurrencyPolicy[](2);
        policies[0] = _policy(address(glass), 500_000_000, 100_000_000);
        policies[1] = _policy(address(wind), 500_000_000, 1_000_000);
        vm.prank(OWNER);
        vault.configureShop(policies, false);
        _bid(BID, 5, 100_000_000);
        vm.expectRevert(ShopVault.InvalidBid.selector);
        vault.fillBid(BID, FILL, SELLER, 2);
        vault.fillBid(BID, FILL, SELLER, 1);
        require(vault.spent(address(glass)) == 100_000_000 && vault.spent(address(wind)) == 0, "wrong currency");
        vm.prank(AGENT);
        vm.expectRevert(ShopVault.InvalidBid.selector);
        vault.reserveBid(keccak256("wrong currency cap"), ORE, address(wind), 1, 5_000_000, DEADLINE);
        vm.prank(AGENT);
        vm.expectRevert(ShopVault.InsufficientFunds.selector);
        vault.reserveBid(keccak256("unfunded wind"), ORE, address(wind), 1, 1_000_000, DEADLINE);
    }

    function testExistingCheckoutPaysVaultDirectly() public {
        MarketCheckout checkout = new MarketCheckout(vm.addr(CHECKOUT_KEY), address(wind), address(glass));
        glass.transfer(BUYER, 4_000_000);
        vm.prank(BUYER);
        glass.approve(address(checkout), 4_000_000);
        MarketCheckout.Offer memory offer =
            MarketCheckout.Offer(keccak256("shop sale"), BUYER, address(vault), address(glass), 4_000_000, DEADLINE);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(CHECKOUT_KEY, checkout.offerDigest(offer));
        vm.prank(BUYER);
        checkout.buy(offer, abi.encodePacked(r, s, v));
        require(vault.availableBalance(address(glass)) == 504_000_000 && glass.balanceOf(BUYER) == 0, "wrong payout");
        require(glass.balanceOf(OWNER) == 0 && checkout.paid(offer.orderId), "proceeds missed vault");
    }

    function fillFour() private {
        vault.fillBid(BID, FILL, SELLER, 4);
    }

    function _bid(bytes32 id, uint32 quantity, uint96 price) private {
        vm.prank(AGENT);
        vault.reserveBid(id, ORE, address(glass), quantity, price, DEADLINE);
    }

    function _configure(uint128 limit, uint96 price, bool paused) private {
        ShopVault.CurrencyPolicy[] memory policies = new ShopVault.CurrencyPolicy[](1);
        policies[0] = _policy(address(glass), limit, price);
        vm.prank(OWNER);
        vault.configureShop(policies, paused);
    }

    function _policy(address token, uint128 limit, uint96 price)
        private
        pure
        returns (ShopVault.CurrencyPolicy memory)
    {
        bytes32[] memory items = new bytes32[](1);
        items[0] = ORE;
        uint96[] memory prices = new uint96[](1);
        prices[0] = price;
        return ShopVault.CurrencyPolicy(token, limit, DEADLINE, items, prices);
    }
}
