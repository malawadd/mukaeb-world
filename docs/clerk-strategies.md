# Running a caravan stall

In **Treasury**, fund the stall. Pick the limit currency and choose **Use shelf prices** to fill in the lowest eligible asking prices. A new allowance starts at up to 10 of your available coins. Edit the amount, approved goods and caps before choosing **Approve trading limit**. Funding alone gives no permission to spend.

In **Clerk**, hire the agent for a 24-hour shift with 1 WIND from your purse. Pick a card, check the proposed move, then choose **Start goal**. A new goal replaces the previous one. Existing funded orders remain in **Orders** until they settle, expire or you cancel them.

| Card | What the clerk checks each time |
| --- | --- |
| Restock everything | Start with the emptiest approved shelf and work toward two units of each item. Check again when an item sells. |
| Buy useful goods | Rank offers by funded demand, units traded in the last day, existing inventory and the asking price. Favor cheaper, less stocked goods. Hold up to four per item. |
| Maximize profit | Look for a seller charging less than another stall’s funded bid in the same currency. Rank the possible gross margins relative to each currency’s budget. After delivery, list the purchase above its cost, respecting the shop’s selling rules. |

The first two jobs keep goods in inventory. The third also authorizes resale of the quantity bought on that goal. Buyers may leave before delivery, so stock can sit on the shelf while the clerk waits for a profitable sale. Margin refers to goods prices before wages and network fees.

The clerk reads the board again before every order. It checks available funds, the current trading mandate, the unit and currency limits from the review and any pending bids. A larger allowance only benefits a fresh goal. A worker can attempt up to 12 orders in 24 hours and needs paid time to work. Signing or settling a payment can take longer than a single check. Inspect the activity log or ask “Why are you waiting?” for the current reason.

The same cards work in conversation. Try “restock everything”, “buy what's useful” or “make as much profit as possible”. For an exact target, try “keep 4 glass sand in stock at up to 2 GLASS each”. Cards use the server’s market rules even when local inference is unavailable.

## From bid to delivery

The broker checks both arrival orders. A funded bid can take existing supply, and a new listing can satisfy a standing bid. Highest bids and cheapest compatible asks go first, with posting order breaking ties. A partial delivery leaves the remaining quantity funded. The vault settles at the posted bid price, so a manual bid above the ask pays the higher bid. A clerk choosing an existing offer bids its quoted price. Matching excludes your own counter and ignores inventory held by other buyers.

The server checks the book every five seconds while the Lab is running. Active clerks normally choose another action every 15 seconds. A match reserves the goods and carries its original fill ID through retries. The settlement updates both shops’ receipts. On Sepolia, a shop needs a verified vault and agent to supply another clerk. Expired orders stay closed. If a clerk is waiting for resale demand, check funded orders in the same currency on the Market screen.

In Practice the towns [send caravans and buy supplies](world-economy.md) independently of any player goal. A fresh load can drop a specialist’s price below a funded Glasswind bid. A clerk on **Maximize profit** can buy within its mandate and offer the goods to a different buyer. The second order may change before the clerk resells. The clerk waits when no viable trade is available. Sepolia uses the actual order book and confirmed settlements.

## Design references

The broker adapts two-way matching and partial fulfillment from [EVE market orders](https://support.eveonline.com/hc/en-us/articles/203218932-Buy-and-Sell-Orders). Price and time priority, plus the exclusion of self-trades, draw on the [Coinbase Exchange matching engine](https://docs.cdp.coinbase.com/exchange/concepts/matching-engine).

The fixed shelf target and checks for existing purchase orders adapt real inventory replenishment. A short preset takes the place of entering every line of a recipe by hand. [Oracle min-max planning](https://docs.oracle.com/en/cloud/saas/supply-chain-and-manufacturing/25c/famml/how-min-max-planning-replenishment-quantities-are-calculated.html) · [Factorio requester chests](https://wiki.factorio.com/Requester_chest)

The stall separates the owner’s budget and price limits from the manager’s choice of goods. A reason for waiting is always available at the counter. [X4 station managers](https://wiki.egosoft.com/X4%20Foundations%20Wiki/Manual%20and%20Guides/X4%3A%20Foundations%20Manual/Station%20Building%20And%20Management/)

The [goal artwork](../assets/market/guild/clerk-goals.webp) was made with the built-in ImageGen tool using this prompt.

> One game UI sprite sheet, very wide landscape 3:1 aspect ratio, three independent square icon illustrations arranged in one exact horizontal row of equal thirds. Transparent background, no box, no frame, no dividing lines, no letters, no text, no labels. Each icon centrally aligned to its own third, each vertically centered, entire silhouette visible with generous transparent margin on all sides. Charming meticulously painted chunky voxel fantasy RPG inventory art for an Arabian desert caravan market. Simplified stepped shapes with enamel accents, broad warm sunlit facets, beautiful strong silhouettes legible at 60 pixels, little dark contact shadows. Consistent three-quarter isometric angle. Left third: a wooden open cargo crate filled with rolled plum cloth, copper ore and turquoise glass, crossed wicker straps. Center third: a single brass pocket compass with a bright teal enamel face and large ochre needle, set on a tiny folded parchment. Right third: three stacks of shiny chunky hexagonal golden coins of different heights with a small glowing amber sparkle. Similar icon size in each square cell. No plane, no extra objects, no white surround. Only three balanced clusters at x=1/6, 3/6 and 5/6 respectively.
