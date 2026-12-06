// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {GuildCoin, IGuildCoin} from "./GuildCoin.sol";

contract ShopVault {
    using GuildCoin for IGuildCoin;

    error Unauthorized();
    error InvalidConfiguration();
    error InvalidBid();
    error TradeUnavailable();
    error InsufficientFunds();

    struct Mandate {
        uint128 limit;
        uint64 deadline;
        uint64 revision;
    }

    struct ItemLimit {
        uint96 priceCap;
        uint64 revision;
    }

    struct CurrencyPolicy {
        address token;
        uint128 limit;
        uint64 deadline;
        bytes32[] items;
        uint96[] priceCaps;
    }

    struct Bid {
        bytes32 item;
        address token;
        uint32 remaining;
        uint64 expiresAt;
        uint96 unitPrice;
    }

    uint256 public constant MAX_FILL = 100_000_000;
    address public immutable registrar;
    address public immutable owner;
    address public immutable settlementOperator;
    address public immutable wind;
    address public immutable glass;
    address public agent;
    bool public active;
    bool public paused = true;

    mapping(address => Mandate) public mandates;
    mapping(address => mapping(bytes32 => ItemLimit)) private limits;
    mapping(address => uint256) public reserved;
    mapping(address => uint256) public spent;
    mapping(bytes32 => Bid) public bids;
    mapping(bytes32 => bool) public paid;

    event Activated();
    event AgentChanged(address indexed agent);
    event PauseChanged(bool paused);
    event Funded(address indexed token, uint256 amount);
    event Withdrawn(address indexed token, uint256 amount);
    event MandateChanged(address indexed token, uint128 limit, uint64 deadline, uint64 revision);
    event ItemLimitChanged(address indexed token, bytes32 indexed item, uint96 priceCap);
    event BidFunded(
        bytes32 indexed bidId,
        bytes32 indexed item,
        address indexed token,
        uint32 quantity,
        uint96 unitPrice,
        uint64 expiresAt,
        uint256 amount
    );
    event BidFilled(
        bytes32 indexed bidId,
        bytes32 indexed fillId,
        address indexed seller,
        address token,
        uint32 quantity,
        uint256 amount,
        uint32 remaining
    );
    event BidReleased(bytes32 indexed bidId, address indexed token, uint32 quantity, uint256 amount);

    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized();
        _;
    }

    constructor(address owner_, address agent_, address operator_, address wind_, address glass_) {
        if (
            block.chainid != 11155111 || owner_ == address(0) || operator_ == address(0) || wind_.code.length == 0
                || glass_.code.length == 0 || wind_ == glass_
        ) revert InvalidConfiguration();
        registrar = msg.sender;
        owner = owner_;
        settlementOperator = operator_;
        wind = wind_;
        glass = glass_;
        _setAgent(agent_);
    }

    function activate() external {
        if (msg.sender != registrar || active) revert Unauthorized();
        active = true;
        emit Activated();
    }

    function setAgent(address nextAgent) external onlyOwner {
        _setAgent(nextAgent);
        _setPaused(true);
    }

    function setPaused(bool nextPaused) external onlyOwner {
        _setPaused(nextPaused);
    }

    function fund(address token, uint256 amount) external onlyOwner {
        if (amount == 0) revert InvalidConfiguration();
        _coin(token).receiveExact(owner, amount);
        emit Funded(token, amount);
    }

    function withdraw(address token, uint256 amount) external onlyOwner {
        if (amount == 0 || amount > availableBalance(token)) revert InsufficientFunds();
        _coin(token).sendExact(owner, amount);
        emit Withdrawn(token, amount);
    }

    function availableBalance(address token) public view returns (uint256) {
        return _coin(token).balanceOf(address(this)) - reserved[token];
    }

    function setMandate(address token, uint128 amount, uint64 deadline) external onlyOwner {
        _setMandate(token, amount, deadline);
    }

    function setItemLimit(address token, bytes32 item, uint96 priceCap) external onlyOwner {
        _coin(token);
        _setItemLimit(token, item, priceCap);
    }

    function configure(
        address token,
        uint128 amount,
        uint64 deadline,
        bytes32[] calldata items,
        uint96[] calldata priceCaps
    ) external onlyOwner {
        _configure(token, amount, deadline, items, priceCaps);
    }

    function configureShop(CurrencyPolicy[] calldata policies, bool nextPaused) external onlyOwner {
        if (
            policies.length == 0 || policies.length > 2
                || (policies.length == 2 && policies[0].token == policies[1].token)
        ) revert InvalidConfiguration();
        for (uint256 index; index < policies.length; ++index) {
            CurrencyPolicy calldata policy = policies[index];
            _configure(policy.token, policy.limit, policy.deadline, policy.items, policy.priceCaps);
        }
        _setPaused(nextPaused);
    }

    function itemLimits(address token, bytes32 item) public view returns (uint96) {
        ItemLimit memory rule = limits[token][item];
        return rule.revision == mandates[token].revision ? rule.priceCap : 0;
    }

    function availableAllowance(address token) public view returns (uint256) {
        Mandate memory mandate = mandates[token];
        uint256 committed = spent[token] + reserved[token];
        return block.timestamp < mandate.deadline && committed < mandate.limit ? mandate.limit - committed : 0;
    }

    function reserveBid(bytes32 bidId, bytes32 item, address token, uint32 quantity, uint96 unitPrice, uint64 expiresAt)
        external
    {
        if (msg.sender != agent) revert Unauthorized();
        if (!active || paused) revert TradeUnavailable();
        Mandate storage mandate = mandates[token];
        if (
            bidId == bytes32(0) || bids[bidId].token != address(0) || item == bytes32(0) || quantity == 0
                || unitPrice == 0 || unitPrice > itemLimits(token, item) || expiresAt <= block.timestamp
                || expiresAt > mandate.deadline
        ) revert InvalidBid();
        uint128 amount = uint128(unitPrice) * quantity;
        if (amount > availableAllowance(token) || amount > availableBalance(token)) revert InsufficientFunds();
        reserved[token] += amount;
        bids[bidId] = Bid(item, token, quantity, expiresAt, unitPrice);
        emit BidFunded(bidId, item, token, quantity, unitPrice, expiresAt, amount);
    }

    function fillBid(bytes32 bidId, bytes32 fillId, address seller, uint32 quantity) external {
        // The market verifies delivery and locks the seller's game inventory before attesting.
        if (msg.sender != settlementOperator) revert Unauthorized();
        if (!active || paused) revert TradeUnavailable();
        Bid storage bid = bids[bidId];
        if (
            fillId == bytes32(0) || paid[fillId] || seller == address(0) || seller == address(this) || quantity == 0
                || quantity > bid.remaining || block.timestamp >= bid.expiresAt
        ) revert InvalidBid();
        uint256 amount = uint256(bid.unitPrice) * quantity;
        if (amount > MAX_FILL) revert InvalidBid();
        paid[fillId] = true;
        bid.remaining -= quantity;
        reserved[bid.token] -= amount;
        spent[bid.token] += amount;
        _coin(bid.token).sendExact(seller, amount);
        emit BidFilled(bidId, fillId, seller, bid.token, quantity, amount, bid.remaining);
    }

    function cancelBid(bytes32 bidId) external {
        Bid storage bid = bids[bidId];
        if (bid.remaining == 0) revert InvalidBid();
        if (block.timestamp < bid.expiresAt && msg.sender != owner && msg.sender != agent) revert Unauthorized();
        uint32 quantity = bid.remaining;
        uint128 amount = uint128(bid.unitPrice) * quantity;
        bid.remaining = 0;
        reserved[bid.token] -= amount;
        emit BidReleased(bidId, bid.token, quantity, amount);
    }

    function _setMandate(address token, uint128 amount, uint64 deadline) private {
        _coin(token);
        if (amount != 0 && deadline <= block.timestamp) revert InvalidConfiguration();
        // Edits replace the price rules. Settled fills and prior commitments still count toward the cap.
        uint64 revision = mandates[token].revision + 1;
        mandates[token] = Mandate(amount, deadline, revision);
        emit MandateChanged(token, amount, deadline, revision);
    }

    function _configure(
        address token,
        uint128 amount,
        uint64 deadline,
        bytes32[] calldata items,
        uint96[] calldata priceCaps
    ) private {
        if (items.length != priceCaps.length || items.length > 16) {
            revert InvalidConfiguration();
        }
        _setMandate(token, amount, deadline);
        for (uint256 index; index < items.length; ++index) {
            _setItemLimit(token, items[index], priceCaps[index]);
        }
    }

    function _setItemLimit(address token, bytes32 item, uint96 priceCap) private {
        if (item == bytes32(0) || priceCap > MAX_FILL) revert InvalidConfiguration();
        limits[token][item] = ItemLimit(priceCap, mandates[token].revision);
        emit ItemLimitChanged(token, item, priceCap);
    }

    function _setAgent(address nextAgent) private {
        if (
            nextAgent == address(0) || nextAgent == owner || nextAgent == settlementOperator
                || nextAgent == address(this) || nextAgent == registrar
        ) revert InvalidConfiguration();
        agent = nextAgent;
        emit AgentChanged(nextAgent);
    }

    function _setPaused(bool nextPaused) private {
        paused = nextPaused;
        emit PauseChanged(nextPaused);
    }

    function _coin(address token) private view returns (IGuildCoin) {
        if (token != wind && token != glass) revert InvalidConfiguration();
        return IGuildCoin(token);
    }
}
