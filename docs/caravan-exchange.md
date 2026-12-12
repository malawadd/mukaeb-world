# Caravan Exchange

The Caravan Exchange is a separate desert market for a saved Mukaeb. The Glasswind outfitter has run out of storm filters and the freight keeper is holding the caravan. Windscar takes Marks. Glasswind takes Seals. A player can exchange the currencies at the bank, deliver a filter, and let an agent clerk sell a carried item from the player’s own stall.

## Play

With Node 24.22.1 or later in that major, run `npm install` and `npm run dev:lab`. Open the URL printed by the launcher (normally `http://127.0.0.1:5220/`) and choose **Caravan Exchange** beside **Play Game**. You enter with your saved Mukaeb or the default traveler if you have no character yet. Follow the objective and highlighted compass marker. Move with WASD, arrow keys, or the touch controls. Press **E** or tap the action that appears by a counter. Open the **Satchel** with its icon or **B**. [Market and HUD design](caravan-exchange-design.md)

Opening a counter brings the merchant into an eye-level view with the menu alongside them, or below them on a phone. Closing the conversation restores your exploration view. Change **First-person conversations** in **Market settings** to keep the exploration camera open during conversations.

1. Ask the Glasswind outfitter about a storm filter. Request a restock if the shelf is empty.
2. At the bank, choose the pool and input currency. Read the minimum received and expiry before exchanging.
3. Ask the Glasswind merchant for an offer. Buy the filter and take it to the freight rack. The driver pays out a salt crate as a game item.
4. Visit the Traders Guild beside Town Bank to license a stall. Deposit the salt crate into its stock and tell the clerk the quantity, currency, and minimum asking price. Open the same market with a second player to buy it. In Testnet, the wallets sign in on Sepolia. [Traders Guild walkthrough](traders-guild.md)

Practice mode keeps its own inventory and currency balances in the fixture book. It starts each visitor with 40 Windscar Marks. Testnet mode reads each wallet’s ERC-20 balances and projects verified receipts into its own inventory. The **Caravan Mint**, just east of the gate, offers repeatable **100 WIND** purses in both modes.

Windscar’s Practice salt contract packs one crate at Glasswind, weighs it at East Waystation, and hands it to the provisioner at Caravan Court. A completed shipment adds one crate to the provisioner’s shelf and records a 3 WIND payout in the ledger. Each Practice instance funds eight shipments. The market session remembers one active shipment per browser, and cancelling releases its reservation. The contract uses the same Lab origin as the Practice market.

The connected Testnet purse refreshes while the tab is visible and when you return to it. The market rechecks submitted bank and shop receipts even after you close the counter. Once it verifies a receipt, it reads both currencies at the same Sepolia block, at or after that receipt.

Choose **Ask the merchant** at the Glasswind outfitter, the Windscar provisioner, or the original staffed stall. In Practice and Testnet, these sellers can answer open-ended questions with their own voice using the local Codex runner and the recent turns in that conversation. Prices, stock, payments, and bargaining replies use the market rules. At a licensed pitch, the clerk follows the owner's reviewed mandate. The market uses authored replies when Codex is unavailable or the preview starts with `--no-codex`.

If a market tab reports a lost server connection, reopen the URL printed by `npm run dev:lab`. Both **Integration Lab** and **Caravan Exchange** must pass the launch check. An earlier Lab process can still load the latest frontend without serving the market API. Stop that process before reusing its ports, or launch another pair with `npm run dev:lab -- --port 5240 --api-port 5241`. Use the exact loopback origin printed by the launcher, since wallet sessions are tied to that origin.

## Set up testnet

1. Copy `.env.integrations.example` to `.env.integrations.local` and configure dedicated testnet accounts. The Sepolia deployer/offer signer can use `WALLET_SECRET` in the ignored `.env.local`. Supply a separate funded player's public address as `MARKET_STARTER_WALLET` to receive 50 WIND during deployment. Fund the player's wallet with Sepolia ETH for gas. Set `MARKET_GLASSWIND_SELLER` or `MARKET_WINDSCAR_SELLER` for separate storefront recipients. Otherwise town sales pay the configured deployment treasury.
2. Run `npm run market:deploy -- --plan` to review the supplies, liquidity, spender addresses, guarded reserve cap, and optional starter. Apply with `npm run market:deploy -- --apply --confirm-sepolia`. To seed only the standard pool first, add `--standard-only`. Reapply the original configuration to resume the same transaction journal. The manifest defaults to `.integration-lab/caravan-exchange.json`; set `MARKET_DEPLOYMENT_FILE` to select a different deployment.
3. Fund a dedicated Hedera testnet worker, associate test SAUCE, and confirm a test HBAR reserve for contract gas. The preparation command is `npm run market:hedera -- --apply --worker <account-id>`. Run it first without `--apply` to review the account and caps. Sign in to the local Codex CLI for live decisions. Signing and network fees use dedicated test accounts. [Hedera setup and fee limits](../server/market/HEDERA.md)
4. Start `npm run dev:lab -- --testnet`, open **Market settings**, and select **Testnet**. Connect an injected Ethereum wallet on Sepolia. The market challenges the wallet to prove its address, and each approval and purchase still goes through the wallet. The Hedera worker selects from independently validated offers and spends only its dedicated Hedera test balance.

The launcher listens on loopback and loads server secrets outside Vite. Use a separate browser profile with test funds for live demos. The deployed contracts and explorer proof can be shared publicly. The local market API and its signer stay on loopback.

### Caravan Mint

Practice purses arrive immediately. In Testnet, connect a Sepolia wallet and choose **Claim 100 WIND**. The mint pays the wallet in the deployed Windscar Marks ERC-20, and the confirmed transfer appears in **Satchel → Ledger**. The recipient needs Sepolia ETH to pay for subsequent swaps and shop purchases.

The testnet launcher uses the manifest treasury when the configured market deployer matches it. Set `MARKET_FAUCET_KEY` to use a dedicated faucet signer funded with WIND and Sepolia ETH. A wallet can claim every 60 seconds, and one market can fund 20 claims per rolling 24 hours. Processes that share a signer and market must share the same market journal. If a request is interrupted, return to the mint and choose **Check settlement** to reconcile the signed payout.

The Mint estimates gas and EIP-1559 fees for each recipient. A wallet receiving its first WIND may need a higher gas limit. Each signed claim is capped at 250,000 gas and 0.0025 Sepolia ETH in total fees. Claims that fail before signing leave the wallet cooldown and town allowance available.

To resume a separate existing Sepolia journal on port 5220, set `MARKET_TESTNET_DATA_DIRECTORY=.integration-lab/caravan-live` in the server environment or `.env.integrations.local` before starting `npm run dev:lab -- --testnet`. This points the Testnet book, recovery tickets and worker journal at that directory. Practice and browser sessions stay in `MARKET_DATA_DIRECTORY` (default `.integration-lab`). No data is copied. Check the directory before enabling testnet signing. Leave the option unset when all records are in one directory.

To run another copy, choose a different `MARKET_INSTANCE_ID`, `MARKET_DATA_DIRECTORY`, and Lab port pair. Clear or override any separate Testnet directory. Give the copy a separate deployment manifest and worker account if it should have its own reserves. The market definition sets item names, starting stock, accepted currencies, station positions, and worker jobs.

For a scripted live verification with dedicated test wallets, run `npm run market:verify -- --init-wallets`, seed the printed owner address during deployment, and start the testnet Lab on port 5240. The verifier can use an alternate loopback origin through `MARKET_VERIFY_ORIGIN`. Run `npm run market:verify -- --apply --confirm-sepolia` to fund the test wallets and exercise both banks and storefronts. The verifier journals sends and writes its public evidence to `.evidence/trading/live-market.json`.

## Components and verification

| Component | Source and behavior |
| --- | --- |
| Game | The market builds its own scene and reads the shared market definitions. The interaction state lives above both renderers. [Market scene](../src/market/CaravanExchange.tsx) · [Definitions and protocol](../src/market/protocol.ts) |
| Book | Fixture and testnet books share rules and have independent journals. The wallet proves stall ownership with a single-use challenge. Each offer reserves one item. A verified payment grants the item once. [Book](../server/market/book.ts) · [Wallet sessions and persistence](../server/market/store.ts) · [Settlement](../server/market/settlements.ts) |
| Sepolia bank | The bank uses official Uniswap v4 contracts. Both pools start at 1:1 and have separate liquidity. The guarded pool caps cumulative net outflow of Glasswind Seals and can be paused by its treasury. Quote, approve, swap, and verify the specific pool and wallet receipt. [Bank adapter](../server/market/bank.ts) · [Deployment](../scripts/market-deploy.ts) · [Contracts](../contracts/market/) |
| Shop checkout | Offers bind the buyer, seller, token, amount, deadline, and order ID. The ERC-20 payment goes directly to the seller. [Checkout integration](../server/market/bank-checkout.ts) |
| Hedera worker | Reads actual SaucerSwap quotes, compares demand and reserve, and asks the isolated model to choose from the eligible offers or hold. The model cannot set amounts, recipients, or signing data. The server matches the confirmed contract call and SAUCE credit before unlocking inventory. [Worker decisions](../server/market/hedera.ts) · [Receipt projection](../server/market/worker.ts) |

Open **Satchel → Ledger** to inspect settlement, the model’s decision, and explorer receipts. A counter also has **Trade details** for its current order. If a wallet submission was interrupted, reconcile the saved hash for that order. Request a new quote when it expires. Inference failure or an invalid model response leaves the Hedera worker on hold.

```sh
npm run check:lines
npm run test:lab
npm run test:market
npm run build
npm run test:browser
```

For the judge walkthrough, show the empty shelf, Hedera worker decision, confirmed exchange, merchant sale, and the filter reaching the caravan. Show the guarded counter as a separate proof of reserve enforcement. A 2–4 minute submission needs human narration. Keep recording and screenshots under `.evidence/trading/`. [Recording and narration cues](caravan-exchange-demo.md) · [Prize and submission rules](https://ethglobal.com/events/agenticmarkets/prizes) · [Uniswap feedback](../FEEDBACK.md)

The market source is available under the [Caravan Exchange MIT license](../LICENSE-caravan-exchange.md). It builds on Mukaeb World’s existing Academy-derived character and shared renderer, and the existing Integration Lab adapters. The town tokens, shop contracts, market square, and restock and checkout flows are new. The reserve policy draws on Daiboon’s design.

## Confirmed deployments and worker trade

The [public Sepolia manifest](caravan-sepolia.json) lists both pool keys and IDs, both token addresses, the checkout, and the deployment transaction hashes.

| Operation | Evidence |
| --- | --- |
| Windscar Marks | [Deployment](https://sepolia.etherscan.io/tx/0xa040a69b73d525541463e257693b07d8a8f49f7b85f1af014a6a7d4c0e9e3f6e) |
| Glasswind Seals | [Deployment](https://sepolia.etherscan.io/tx/0x2c19f470b910f876c0da646138840bd8383996a98be6ee13e474af5474d6ff0d) |
| Direct-to-seller checkout | [Deployment](https://sepolia.etherscan.io/tx/0x14ed6f26deea8915d46258c4c2df2be0136921f635292ba665ad3c8a19ffa161) |
| Standard Uniswap v4 pool | [Initialization and liquidity](https://sepolia.etherscan.io/tx/0x3e982b0ea5a9ffee7ff409bd0bcd9617bcdefa0c07321c0e8f4f27e49b560b36) |
| Guarded Uniswap v4 pool | [Reserve hook deployment](https://sepolia.etherscan.io/tx/0x8c09fd5c5f516e726109ea04851cf892c9fe1ba3d9b34cd1a5d6fa8314d1a919) · [Initialization and liquidity](https://sepolia.etherscan.io/tx/0xeacbf00022787e1ccbce392a767cd19d8f3a61bb983ff2b2fd3daf7c1748307c) |
| Model-selected restock | The worker chose a standard restock for two outstanding filters. The swap paid 0.01 test HBAR and received 0.554476 test SAUCE, meeting its 0.548931 minimum. The receipt charged 0.22872945 test HBAR in fees. The market credited two filters after reconciliation. [SaucerSwap settlement](https://hashscan.io/testnet/transaction/0.0.11733787-1796521297-588983045) |
| Standard counter swap | Exchanged 12 WIND for 11.684415 GLASS in the first test wallet. [Swap receipt](https://sepolia.etherscan.io/tx/0xe23491292c108ddfc737b4405b70922d496c65a9f86a8575bfec2900e82cac01) |
| Guarded counter swap | Exchanged 12 WIND for 11.684415 GLASS in the second test wallet. The hook counted 11.684415 GLASS of net outflow against a 100 GLASS cap. [Swap and reserve event](https://sepolia.etherscan.io/tx/0x64f0a7dde9abdf22d086c110e0425904600ba51728f392e51f649e87e8534e18) |
| Outfitter checkout | Paid 5 GLASS for a storm filter. The saved market state consumed the filter at the freight rack and awarded one salt crate. [Payment receipt](https://sepolia.etherscan.io/tx/0xb58c05b6d234be44dbe1e920f8502e57a47235da6cb93a291fb8f7919e5ac817) |
| Player stall checkout | The second wallet paid 3 GLASS directly to the first wallet for the salt crate. [Payment receipt](https://sepolia.etherscan.io/tx/0x9f6e73d50b7aa063e19e9412c98046e8fc46e6ff5e641854859fa34a999ab6b4) |
| Caravan Mint | A dedicated test wallet received 100 WIND, taking it from 38 to 138 WIND. Replaying the same claim returned its original receipt and the balance stayed at 138 WIND. [Mint transfer](https://sepolia.etherscan.io/tx/0x845bfb131c7dc10db96760031974dbae6ba56d14d4646f4fd4a8c6e0909c3946) |

The live walkthrough used two dedicated test wallets through the same market API as the browser client. Browser coverage exercised the market flow in fixture mode and rejected a wrong-chain or wrong-account signing request. The fork rehearsal checked both directions on both pools, pause and reserve refusals, and treasury recovery. [Fork runbook](../contracts/market/README.md)
