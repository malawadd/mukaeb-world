# Trade across Windscar

Run `npm run dev:lab` and open [Caravan Exchange](http://127.0.0.1:5220/#/market) in **Practice**. The server runs the same economy for everyone in that journal. A player can close the browser and the towns keep working. Testnet keeps its own ledger. Only verified purchases count toward its goods history.

## Follow a load

1. Open **Market** or press **G**. **Recent trades** starts on all goods and currencies. Pick a sale to see the corresponding item and currency. Choose **All goods · All coins** to return to the full feed.
2. Compare the last sale with the current shelf price. Select **Open orders** for the best offers, quantities and funded buyers. A price change while reviewing a Guild order requires another look before payment.
3. Choose **Supply routes**, then a good. Read the freight log to see where it came from and who needs it. **Visit source** takes you into the district. At the local station you can halve the remaining journey once per load. An eligible East Waystation relay can also dispatch that load faster. The next market tick handles unloading.
4. Back in the Exchange, look for a porter carrying that shipment in either view. Ask a specialist “Where does this come from?”, “When is the next delivery?” or “Why did the price change?” The answers use the current dispatch and shelf records.

| Good | Route | Use |
| --- | --- | --- |
| Copper ore | Northwatch mines through Halim’s pass to Tamar | Filter frames |
| Rough hide | West Spring yards through East Waystation to Rima | Filter seals |
| Glass sand | Glasswind sieve beds through East Waystation to Safa | Filter cores |
| Salt crates | Glasswind salt pans through East Waystation to Windscar | Provisions for West Spring pack trains |
| Storm filters | Glasswind Outfitter through East Waystation to Amber Cistern | Water intake maintenance |

Glasswind buys two ore, one hide and two sand to make one filter. If ore runs short, the other ingredients wait on the bench. Crews buy finished filters for the outbound convoy. Windscar’s kitchens buy salt. The public counters keep the last unreserved filter and salt crate for adventurers when supplying those crews. Completing a personal salt freight job adds one crate and one 3 WIND sale paid by that job’s existing allocation.

## How the market moves

The server advances in ten-second steps. Every five minutes the roads cycle through clear weather, eastbound demand and a ridge storm. Rushes increase consumption. Storms slow production and add twenty seconds to new journeys. A district packs goods up to its storage limit and dispatches when its counter needs a delivery. A trader pays the source when cargo arrives. The money goes back into the common operating fund.

Each shelf starts with its catalog price. A shortage adds two coins. An ample fresh delivery or a surplus can lower the price by one. Dust, heavy demand or a rush can raise it by one. These adjustments are alternatives, with a floor of one coin. The board gives the reason for the current shelf price. A wholesale arrival, a later retail purchase and a player’s offer can all settle at different prices.

The towns start with a common reserve of 520 GLASS and 160 WIND in addition to shop balances. They rebalance free cash above and below counter operating targets, protect outstanding bids and skip purchases they cannot fund. Player vaults never contribute to this reserve. Existing orders get first access to deliveries. Town buyers then prefer the cheapest available player offer at or below their local shelf price. A paid [shop clerk](clerk-strategies.md) can compete within its own approved limits. A listing does not guarantee a sale.

**Recent trades** combines the last 100 market fills, up to 20 recent fills per item and currency, and your shop’s recent receipts. Identical IDs count once. Charts show settled prices and unit volume. The 15-minute, 24-hour and 7-day windows report each currency separately. Unloading counts only if goods change hands for payment. Packing, crafting, consuming, posting a bid and moving an already purchased load do not add sales.

## Operating and testing

The Practice clock lives in the SQLite market journal. The server checks every two seconds and commits one transaction for all due steps. A second timer sees the saved next tick. Restarting reconciles overdue cargo and runs up to six catch-up steps. Leaving the server off overnight skips most of that time. District priority is a Practice interaction. The client checks station proximity and the server checks the district, shipment ID and existing priority flag.

- [Routes and tuning](../server/market/world-routes.ts) define origins, production, targets, loads, weather and trip times.
- [Clock](../server/market/world-economy.ts) and [market](../server/market/world-market.ts) coordinate goods, budgets, bids and sales. [History](../server/market/world-history.ts) compresses closed hours and retains seven days of town activity. Player receipts stay in the Guild journal.
- Run `npm run test:market`, `npm test`, `npm run build` and `npm run check:lines`. For browser scenarios point `MUKAEB_TEST_ORIGIN` at an isolated lab with a fresh `MARKET_DATA_DIRECTORY` and set `MUKAEB_TEST_MARKET=1`. Run `npx playwright test tests/exchange-movements.spec.ts tests/district-trade.spec.ts --workers=1`.
- For legacy browser scenarios with exact opening prices or a required empty filter shelf, set `MUKAEB_STATIC_MARKET=1` **on a separate fresh lab** before startup. That opt-in fixture stops town production and retains the scripted wholesale example. Leave it unset for ordinary play and the movement tests.
