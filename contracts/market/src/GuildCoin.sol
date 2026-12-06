// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

interface IGuildCoin {
    function balanceOf(address owner) external view returns (uint256);
    function transfer(address recipient, uint256 amount) external returns (bool);
    function transferFrom(address sender, address recipient, uint256 amount) external returns (bool);
}

library GuildCoin {
    error PaymentFailed();

    function receiveExact(IGuildCoin coin, address sender, uint256 amount) internal {
        uint256 balance = coin.balanceOf(address(this));
        if (!coin.transferFrom(sender, address(this), amount) || coin.balanceOf(address(this)) != balance + amount) {
            revert PaymentFailed();
        }
    }

    function sendExact(IGuildCoin coin, address recipient, uint256 amount) internal {
        uint256 balance = coin.balanceOf(recipient);
        if (!coin.transfer(recipient, amount) || coin.balanceOf(recipient) != balance + amount) {
            revert PaymentFailed();
        }
    }
}
