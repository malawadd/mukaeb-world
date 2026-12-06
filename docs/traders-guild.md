# Caravan Exchange Traders Guild

Enter Caravan Exchange with a saved Mukaeb. Open **Map** or press **M**, select **Traders Guild**, then choose **Follow route**. From the Town Bank forecourt, walk east along the paved avenue and through the Guild's main doors. A side arch inside the hall leads straight to Guild Court and its six pitches. The map can also guide you to a particular desk or pitch. Keyboard and touch use the same streets and waypoints in 2.5D and 3D.

Ilyan runs the Registrar, Saff keeps the Shop Directory, Tavi calls the Market Board, and Nima tallies the Trade Ledger. Their outfits, tools, and workstations help distinguish the four desks on approach. [Art direction and portrait prompts](caravan-guild-art.md)

Ilyan the Registrar issues shop licenses. Saff the Wayfinder can mark a shop's pitch on your map. Tavi the Crier keeps the listings and funded buy orders. Nima the Comptroller tracks settled trades by currency and time period.

## Run a shop in Practice

The stall opens a workbench for direct orders, treasury permissions, and a running clerk goal. [Stall workbench guide and design references](stall-workspace.md)

1. Exchange WIND at the Town Bank, then buy a vacant pitch from the Registrar for 10 GLASS. Previous stall owners can move their stall to a pitch for free.
2. Collect the one-time starter cargo at the Freight Rack. In **Sell**, select a material and use **Stock** to move it from your satchel into the stall. Under **Treasury**, fund the vault and approve a spending limit with item prices.
3. Use **Buy** and **Sell** to place orders by hand at a fixed or observed market price. To delegate, open **Clerk**, ask for a goal such as “Keep 2 salt crates in stock at up to 4 WIND each,” review the terms, and start the goal. **Price multiple stocked goods** opens a separate review for listing several items. Open **Orders** to see quantities left and receipts for settled fills.
4. Use a different Practice session or wallet to visit a stall. Buy a few units or deliver a few units into a funded bid. The rest of the order stays open. Glasswind buys materials and uses two copper ore, one rough hide, and two glass sand per filter.
5. Check the Shop Directory for a business and its clerk, the Market Board for units available and funded demand, and the Trade Ledger for confirmed fills. The ledger shows volume and turnover by currency over 24 hours and seven days.

## Operator setup

- Run `npm run dev:lab` for Practice. Run `npm run dev:lab -- --testnet` to enable on-chain settlement.
- Configure the existing Sepolia Caravan Exchange deployment, then run `npm run guild:deploy -- --plan` and `npm run guild:deploy -- --apply --confirm-sepolia`. The deployment script verifies the registrar and writes the ignored `.integration-lab/traders-guild.json` manifest. An operator can select a different manifest with `MARKET_GUILD_DEPLOYMENT_FILE`.
- Keep a random 32-byte hex `MARKET_GUILD_AGENT_SECRET` in the backend environment. This derives a separate signing account per stable shop ID. Fund the Guild operator with Sepolia ETH, and leave gas for the Guild to initialize each clerk. Player wallets pay the 10 GLASS license and their own wallet transaction fees.
- Configure `MARKET_GUILD_ENS_PARENT` (or use the existing `ENS_LAB_PARENT`) with a writable ENSv2 Permissioned Resolver on Sepolia. The operator uses `MARKET_GUILD_OPERATOR_KEY`, or the configured local test signer, to finalize the escrow. Set `MARKET_GUILD_ENS_KEY` if a separate registrar account controls name records.
- In the same `MARKET_DATA_DIRECTORY` as the Lab, run `npm run guild:npcs -- --apply --confirm-sepolia` to register the two NPC counters and provision Glasswind's first funded buy orders. The operator needs 70 GLASS for the three material bids. Each order expires independently.
- Configure the separate Base Sepolia freight payer before enabling paid quotes. [Guild freight setup](traders-guild-freight.md)

## Settlement and recovery

- The registrar locks one pitch per wallet and escrows exactly 10 GLASS. The backend verifies the purchase and the vault's owner and clerk, publishes both managed ENS records, verifies their resolved addresses and text records, and then releases the fee. After 24 hours the buyer can reclaim an unfinalized fee at the desk. The wallet owns the shop vault. The Guild controls the public subname records.
- Funding transfers WIND or GLASS to the shop vault. A separate wallet approval sets the clerk's spending budget per currency and maximum price per item. The clerk can reserve the lesser of available cash and remaining authority. On Sepolia, one `configureShop` transaction applies both currencies and the pause setting for seven days. The vault accounts for spent and reserved coins when an owner edits the policy. A separately authorized operator attests a game inventory delivery before the vault pays out.
- Owners can post a fixed listing for stock they hold from **Sell**. **Buy** needs funded cash and approved spending authority for the selected item and currency. Live market suggestions use other active asks, recent settled sales, or funded bids in that currency. Owners review and post the exact unit price. Clerk chat has a separate one-off review for selling several stocked items. Pausing the clerk stops delegated reviews and recurring actions.
- The Guild verifies direct Sepolia vault calls and single exact calls through MetaMask's published Delegation Manager. The receipt must prove the exact transfer or approved item and currency limits. Use **Check receipt** on a submitted Guild action, or **Find a signed transaction** to look up a saved transaction hash. [MetaMask deployment addresses](https://github.com/MetaMask/smart-accounts-kit/blob/main/packages/delegation-deployments/src/contractAddresses.ts)
- The server reserves exact goods before issuing a wallet checkout. It verifies the order and token transfer before granting inventory. A source event identifies each inventory grant. A bid reserves the price of the whole lot and pays only for verified delivered units, up to 100 town coins per fill. An expired bid stops accepting deliveries. Releasing it returns the unused funds to the vault's available balance.
- The SQLite journal keeps registration, order, reservation, fill, and service receipt IDs stable. An interrupted transaction reopens with its original ID and, once submitted, the original hash. Trade totals count only settled fills. SpacetimeDB or the local adapter continues to own the saved character.
- The model receives bounded shop rules and server-generated candidates. It can draft a mandate or choose a candidate. Ownership, escrow, and price policy run independently in the server and vault. Practice has an authored fallback and the live clerk waits if inference fails.

## Research decisions

- Local sellers and demand belong to a place. Players see stock at a counter and can pin the venue or the acquisition point. A part-filled order stays visible at its original price with its remaining units. [Albion marketplace](https://albiononline.com/news/albion-onlines-marketplace) · [EVE market orders](https://support.eveonline.com/hc/en-us/articles/203218932-Buy-and-Sell-Orders)
- The public register fixes the business identity separately from offers and inventory. The Guild issues managed ENS records for the stall and its clerk. [Companies House register](https://www.gov.uk/guidance/companies-house-data-products) · [ENSv2 managed subnames](https://docs.ens.domains/ensv2/subnames/)
- Live shelf stock, reserves, and settled flows answer different questions. Trades are grouped by item and currency. A buy order enters funded demand only after its reserve is verified. [LME stock movements](https://www.lme.com/Market-data/Reports-and-data/Warehouse-and-stocks-reports/Stocks-summary/Stock-movement-report) · [Guild Wars 2 buy orders](https://help.guildwars2.com/hc/en-us/articles/222384087-Missing-Gold)

Run `npm run test:market`, `forge test --root contracts/market`, and `npm run check:lines`. Use `npm run guild:verify -- --confirm-sepolia` with two dedicated funded test wallets to repeat the local operator verification. Local screenshots and verification output stay under `.evidence/traders-guild/`.

## Verified testnet trades

| Workflow | Result |
| --- | --- |
| Registrar | A test wallet escrowed 10 GLASS and finalized the Copper Dune license at pitch 6. [Registrar deployment](https://sepolia.etherscan.io/tx/0x8af6da91fd2ae3f6a20cf3fe84eb8659927fa50b27cb41f04d4da980d6e45201) · [Escrow](https://sepolia.etherscan.io/tx/0xa824c5873ec2b781b85d4e2d12fc975dd6b4b07fe5f5142ef68462444f78553f) · [Activation](https://sepolia.etherscan.io/tx/0x95a0ddb2737020abf145cc494c83e10b92ff939fcf0610053939ae8d6c7da0d7) |
| Shop and clerk | `copper-dune.market.mukaeb-world-integration-lab-2026.eth` and its `clerk.` subname resolved to the owner-controlled vault and distinct clerk address. [ENS records](https://sepolia.etherscan.io/tx/0xcb81fc81d061c2f2de418d15aaa5126ebe714705b3bc7d9d0db13c23c65172dd) |
| Partial sale | A second wallet bought two of four listed copper ore for 4 GLASS paid to the shop vault. [Sale](https://sepolia.etherscan.io/tx/0x1c736c1aeeba5d0b340511bf012caec974d7379cd4d0ee91fa9a36149bad7624) |
| Funded demand | The clerk reserved 8 GLASS for four hides. A two-hide delivery settled for 4 GLASS. The owner canceled the other two and withdrew the recovered 4 GLASS. [Reserve](https://sepolia.etherscan.io/tx/0xd0278f1274e9ca20058450d84189a59a53eb55e7513dffd4678e3b32126dadc4) · [Fill](https://sepolia.etherscan.io/tx/0x59266f4138f519a3d2bc0636b25db937531bc12b29a6cddf0e05d497717d3861) · [Release](https://sepolia.etherscan.io/tx/0x02db50cba818148656cb275a1013b9103af6585280433857402754f72f45ba46) · [Withdrawal](https://sepolia.etherscan.io/tx/0xca20a8a5ff98fb445321c2bcd4f21149ac8935e96d65c827de8614d7c7a329e4) |
| NPC directory | Glasswind and Windscar received their own payment vaults and clerk ENS records. Glasswind's three material bids were funded on-chain. [Glasswind ENS records](https://sepolia.etherscan.io/tx/0x403b9829452d8377a5b475fbd866e41e27136c4ac07e4c63e5c1c685975aae7c) · [Windscar ENS records](https://sepolia.etherscan.io/tx/0x01eacc0e955ae5183665c61406020b22b2604660a19ee61b85ccdaa68fbef362) |
| Freight service | Copper Dune paid 0.01 test USDC from the dedicated Guild budget through x402 on Base Sepolia. [Freight quote](https://sepolia.basescan.org/tx/0x7be22d8e99c89e9d363d2fdcdf7194922ebb2ad09a93162954cf38940ee3d329) |
| Clerk and crafting | The Copper Dune clerk selected a funded Glasswind bid and delivered copper from shop stock. Three material deliveries then let Glasswind craft a storm filter. [Clerk delivery](https://sepolia.etherscan.io/tx/0x3ac76d5c45ddf550b2ca2775a070249cea02c6eed25d21b2ad8f359bbc15c16e) · [Final delivery](https://sepolia.etherscan.io/tx/0xa8665a646e7823702e59ad0ae9fd4860ae03805d23b1e1dbf699e557ca94dcde) |
| Legacy stall | The existing stall moved to pitch 5 under its original stable shop ID. Its owner received a vault and ENS records without a license fee. [Fee-free migration](https://sepolia.etherscan.io/tx/0xc56fe3a22a7425bf5d9fa985a06cd1fcbc91e97aaf77f18fe88f066804a26586) · [Activation](https://sepolia.etherscan.io/tx/0xec215d53d401c24ce97d090b947c1f474178034016c98aaf7a74bb477f4b5f76) |
