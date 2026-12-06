# Glasswind quartermaster

The quartermaster restores storm-filter stock by exchanging test HBAR for test SAUCE through the canonical SaucerSwap V1 Hedera testnet router `0.0.19264`. The swap uses wrapped HBAR `0.0.15058` in its route and credits SAUCE `0.0.1183558` to the worker. Town currencies and player cash stay on Sepolia. [SaucerSwap testnet deployments](https://docs.saucerswap.finance/developers/contracts)

## Set up the worker

Set `MUKAEB_MARKET_HEDERA_WORKER_ID` and `MUKAEB_MARKET_HEDERA_WORKER_KEY` together in the ignored `.env.integrations.local` to use a dedicated testnet worker. The defaults are the Lab’s existing `MUKAEB_HEDERA_NPC_ID` and `MUKAEB_HEDERA_NPC_KEY`. The setup command also uses `MUKAEB_HEDERA_TREASURY_ID` and `MUKAEB_HEDERA_TREASURY_KEY` for one bounded top-up and to sponsor the SAUCE token association. Confirm the account and fee limits with the read-only command first.

```sh
node --experimental-sqlite --import tsx scripts/market-hedera.mjs
node --experimental-sqlite --import tsx scripts/market-hedera.mjs --apply --worker 0.0.11733787
```

Use your worker account ID on the second line. The command is pinned to testnet. It sends at most one 1 HBAR top-up if the worker needs test HBAR. It then checks a fee estimate for the sponsored SAUCE association, capped at 3 test HBAR, with both accounts signing locally. Save the output and repeat the same command to reconcile an interrupted submission using `.integration-lab/market-hedera-setup.sqlite`. [Hedera fee estimation](https://hedera.com/blog/hip-1261-a-developer-guide-to-simple-fees/)

Start the market in live testnet mode with an available Codex CLI session. Funds stay in the worker’s account. The player’s wallet is never the Hedera payer.

## Decision and settlement

- Read current stock and demand plus a live exact-input quote for 0.005 and 0.01 test HBAR. Offer one or two lots respectively only if the slippage-adjusted output covers at least 0.25 SAUCE per lot. The worker holds when uncertainty or the minimum reserve makes an offer ineligible.
- The isolated model receives only structured facts and chooses an eligible lot size or hold. The game stores the reason and the immutable transaction plan. Missing or invalid model output holds the order.
- Before signing, confirm testnet account, SAUCE association, live price, expiry, max fee of 0.50 test HBAR, and a post-trade reserve of at least 0.10 test HBAR under the ceiling. The SDK call uses a fixed contract, route and recipient.
- Reconcile the exact transaction against Mirror Node. The parent record must match the fixed router, calldata and HBAR input. The decoded output must match the SAUCE credit to the worker in transaction child records. Only then does the market add the chosen number of filters once.

The reserve and on-chain fees are reported in test HBAR. The SaucerSwap quote and confirmed credits are in test SAUCE. Stock is the number of game filter lots released once the procurement trade settles.

## Testnet setup evidence

Worker `0.0.11733787` received one test HBAR from treasury `0.0.11733760`. The treasury then paid 0.93785098 test HBAR to associate the worker with SAUCE. An earlier association with a 0.50 HBAR fee cap was rejected by consensus. The setup journal retains that transaction and the sponsored replacement as separate steps. [Top-up](https://hashscan.io/testnet/transaction/0.0.11733760-1796520962-907496044) · [Sponsored SAUCE association](https://hashscan.io/testnet/transaction/0.0.11733760-1796521203-545341562) · [Rejected association](https://hashscan.io/testnet/transaction/0.0.11733787-1796520996-733048722)
