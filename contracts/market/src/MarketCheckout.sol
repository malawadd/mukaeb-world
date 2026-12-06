// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

interface ICheckoutCoin {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

contract MarketCheckout {
    struct Offer {
        bytes32 orderId;
        address buyer;
        address seller;
        address token;
        uint256 amount;
        uint64 deadline;
    }

    bytes32 private constant DOMAIN_TYPE = keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");
    bytes32 private constant OFFER_TYPE = keccak256("Offer(bytes32 orderId,address buyer,address seller,address token,uint256 amount,uint64 deadline)");
    uint256 private constant LOW_S = 0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0;
    address public immutable issuer;
    address public immutable wind;
    address public immutable glass;
    mapping(bytes32 => bool) public paid;

    event Sale(bytes32 indexed orderId, address indexed buyer, address indexed seller, address token, uint256 amount);

    constructor(address issuer_, address wind_, address glass_) {
        require(issuer_ != address(0) && wind_.code.length > 0 && glass_.code.length > 0 && wind_ != glass_, "invalid market");
        issuer = issuer_;
        wind = wind_;
        glass = glass_;
    }

    function offerDigest(Offer calldata offer) public view returns (bytes32) {
        bytes32 domain = keccak256(abi.encode(
            DOMAIN_TYPE, keccak256("Mukaeb Caravan Exchange"), keccak256("1"), block.chainid, address(this)
        ));
        bytes32 body = keccak256(abi.encode(OFFER_TYPE, offer.orderId, offer.buyer, offer.seller, offer.token, offer.amount, offer.deadline));
        return keccak256(abi.encodePacked("\x19\x01", domain, body));
    }

    function buy(Offer calldata offer, bytes calldata signature) external {
        require(msg.sender == offer.buyer && offer.seller != address(0) && offer.seller != msg.sender, "invalid parties");
        require(!paid[offer.orderId] && block.timestamp <= offer.deadline && offer.amount != 0, "invalid offer");
        require(offer.token == wind || offer.token == glass, "invalid currency");
        require(signature.length == 65, "invalid signature");
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly ("memory-safe") {
            r := calldataload(signature.offset)
            s := calldataload(add(signature.offset, 32))
            v := byte(0, calldataload(add(signature.offset, 64)))
        }
        require(uint256(s) <= LOW_S && (v == 27 || v == 28) && ecrecover(offerDigest(offer), v, r, s) == issuer, "invalid signer");
        paid[offer.orderId] = true;
        require(ICheckoutCoin(offer.token).transferFrom(offer.buyer, offer.seller, offer.amount), "payment failed");
        emit Sale(offer.orderId, offer.buyer, offer.seller, offer.token, offer.amount);
    }
}
