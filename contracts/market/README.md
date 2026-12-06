# Caravan Exchange contracts

Both town currencies are fixed-supply six-decimal test ERC-20s. A wallet keeps its exchange proceeds and signs its own purchases. The checkout verifies an EIP-712 offer against the configured issuer before transferring directly from the buyer to the seller, and a paid order ID cannot be reused.

The standard bank uses the official Uniswap v4 PositionManager. The guarded bank uses a separate position supplied by the town treasury and a fresh hook inspired by Daiboon's reserve policy. Both quote and trade through official v4 periphery on Ethereum Sepolia. The guarded hook measures cumulative net Glasswind Seal outflow from swaps, with protocol fees excluded from replenishing usable allowance. Treasury pause stops swaps and additions. The owner can remove and recover its own liquidity while paused.

## Deploy or reconcile

Set an Ethereum Sepolia RPC and a funded test wallet in the ignored configuration. `MARKET_DEPLOYER_KEY` and `MARKET_OFFER_KEY` default to the local `WALLET_SECRET`. The offer signer attests shop orders. Role keys never go to a browser. Set `MARKET_STARTER_WALLET` to grant a separate game wallet 50 test Windscar Marks, or leave it empty to allocate both supplies to the deployer initially.

```sh
node --import tsx scripts/market-deploy.ts --plan
node --import tsx scripts/market-deploy.ts --apply --confirm-sepolia
```

Use `--standard-only` to seed the standard counter first. Re-run the same application command with the same wallet and starter settings to reconcile an unresolved step. The default manifest and journal are under `.integration-lab/`. Set a separate `MARKET_DEPLOYMENT_FILE` for a separate market. Both market processes must use the same manifest. Do not discard a deployment journal that records a possibly submitted transaction.

The initial position for each counter is funded separately with up to 500 of each coin. The guarded allowance starts at 100 Glasswind Seals. Deployed addresses and the pool identifiers appear in the manifest after receipt and active-liquidity checks.

## Verify

```sh
forge test --root contracts/market
```

For a realistic local rehearsal, point `SEPOLIA_RPC_URL` at a loopback Anvil fork of Ethereum Sepolia with chain ID `11155111`. Set the deployer and offer signer to the Anvil test mnemonic, the starter to its second account, and the manifest under `.evidence/trading/`. Apply to the loopback fork, then run `node --import tsx scripts/market-deploy-smoke.ts`. The smoke test checks both directions on both pools, wallet checkout, reserve and pause refusals, and guarded liquidity recovery. Fork hashes belong to the local chain.

[Uniswap v4 deployment addresses](https://developers.uniswap.org/docs/protocols/v4/deployments) · [Pool creation](https://developers.uniswap.org/docs/protocols/v4/guides/create-pool) · [Single-hop swaps](https://developers.uniswap.org/docs/sdks/v4/guides/swapping/single-hop-swapping)
