# Uniswap developer feedback

Caravan Exchange uses Uniswap v4 as a game bank for two issued town currencies on Ethereum Sepolia. The two counters use separate pools for the same token pair. One uses standard liquidity management and the other protects a treasury reserve through a hook. Players sign swaps from their own wallets.

- The official deployment tables made it straightforward to discover Sepolia’s PoolManager, PositionManager, Quoter, and Universal Router. The exact router version also matters to action encoding. A version-specific ABI and transaction fixture linked from each deployment row would make that pairing easier to verify.
- A hook rejection is meaningful gameplay feedback. The exchange needs to explain a treasury cap, a paused bank, or insufficient liquidity. Typed quote failures or a documented revert-decoding example would help applications preserve that distinction.
- The settlement examples show how to execute a swap. An end-to-end receipt example that verifies the PoolManager pool ID, actual ERC-20 recipient and amounts, and a hook event would make it easier to fulfill a game order from a verified receipt.

[Bank integration and contract references](docs/caravan-exchange.md) · [Uniswap developer feedback form](https://developers.uniswap.org/hackathon-feedback)
