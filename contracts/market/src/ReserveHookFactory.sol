// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {TownReserveHook} from "./TownReserveHook.sol";
import {IBankManager} from "./BankPool.sol";

contract ReserveHookFactory {
    function deploy(
        bytes32 salt, IBankManager manager, address treasury, address currency0, address currency1, address reserve, uint128 cap
    ) external returns (address) {
        return address(new TownReserveHook{salt: keccak256(abi.encode(msg.sender, salt))}(
            manager, msg.sender, treasury, currency0, currency1, reserve, cap
        ));
    }
}
