# Caravan Exchange stall workspace

Open your licensed pitch to manage its clerk, stock, orders, and treasury from the same workbench. The wide layout keeps the clerk in view on desktop. On touch screens, the workbench opens below the counter conversation.

## Design references

- X4 station managers separate the operating account from trade parameters and let the owner set or delegate pricing by ware. The stall separates the treasury balance, committed funds, and the clerk’s current authority. Item and currency limits live beside the clerk’s goal. [Egosoft station management](https://wiki.egosoft.com/X4%20Foundations%20Wiki/Manual%20and%20Guides/X4%3A%20Foundations%20Manual/Station%20Building%20And%20Management/?language=en&rev=87.1)
- EVE’s market explains buying and selling as orders with a price and a remaining quantity, including when an order fills in parts. Stall cards show units and coin prices before the player places an order. Orders stay visible as they fill. [EVE buy and sell orders](https://support.eveonline.com/hc/en-us/articles/203218932-Buy-and-Sell-Orders)
- Guild Wars 2 holds the funds behind a buy order until it fills or is canceled. The stall shows the cost of a bid before submission and distinguishes uncommitted coins from reserves. [ArenaNet Trading Post support](https://help.guildwars2.com/hc/en-us/articles/222384087-Missing-Gold)
- Factorio’s requester chests ask for a defined stock level. For the Guild, a restocking goal gives the clerk a stopping condition and subtracts already requested units before it places another bid. [Factorio requester chest](https://wiki.factorio.com/Requester_chest)

## Use the workbench

1. Fund the treasury with WIND or GLASS. **Available** is the unreserved balance. **Reserved** is the amount committed to live bids. The trading limit is the wallet-approved authority the clerk can use within its approved item and price scope.
2. Use **Buy** or **Sell** to select a ware, currency and units. Enter a price or ask for a market reference. Review the total before posting. Funded bids automatically match eligible supply. Unfilled units remain open. A sale draws on goods already in your stall.
3. In **Treasury**, select **Use shelf prices** to prefill the cheapest eligible price for each good in one currency. Check the amount and scope before approval. In Testnet your wallet signs. In **Clerk**, hire the agent, pick a [strategy](clerk-strategies.md) or request a specific goal, review the plan and choose **Start goal**. The local Lab server keeps checking while the shop window is closed. Use **Pause goal** to stop new decisions and **Orders** to manage existing commitments.

In **Clerk**, ask “Why aren’t you buying?” or choose **Trading status** to check the active goal, spending authority, and open bids. **Suggest restock** looks through goods the clerk may buy, then offers one reviewed draft when it finds a usable price. Choose **Start goal** to put the clerk to work.

Street shops, the Mint, the Town Bank, the Freight Rack, visiting stalls, and the Guild board use the workbench layout. Each counter keeps its own services, prices, and checkout.

## Material artwork

The live asset directory holds transparent 320-pixel WebP icons for copper ore, rough hide, and glass sand. Original ImageGen PNGs and visual checks stay in the Git-ignored `.evidence/stall-workspace/` directory.

<details>
<summary>ImageGen material prompts</summary>

**copper-ore**

> Original inventory icon for Mukaeb World, a warm low-poly desert trading adventure. A polished, hand-painted isometric game prop seen in three-quarter view, centered with generous clear margins. Natural warm sunlight from the upper left, visibly faceted matte forms, slight painted surface patina, chunky shapes readable as a 48px inventory thumbnail. Transparent canvas, clean cutout edges, no environment, no drop shadow outside object, no text, no plaque or frame, no glow. Match the proportions and warm sandstone colors of handcrafted wooden bazaar props. Square composition. Three chunky unrefined dark red-brown rock chunks with irregular broad oxidized copper faces catching the light, one prominent piece with a few small malachite flecks. The texture is clearly freshly mined ore with some visible bedrock. No gold or magical crystal.

**rough-hide**

> Original inventory icon for Mukaeb World, a warm low-poly desert trading adventure. A polished, hand-painted isometric game prop seen in three-quarter view, centered with generous clear margins. Natural warm sunlight from the upper left, visibly faceted matte forms, slight painted surface patina, chunky shapes readable as a 48px inventory thumbnail. Transparent canvas, clean cutout edges, no environment, no drop shadow outside object, no text, no plaque or frame, no glow. Match the proportions and warm sandstone colors of handcrafted wooden bazaar props. Square composition. A neatly folded rough tan-brown animal hide for tanning, with scalloped irregular cut edges, warm chestnut suede underside and subtle short fibers on top. A small dark red cord secures the folded bundle. No animal body parts or gore.

**glass-sand**

> Original inventory icon for Mukaeb World, a warm low-poly desert trading adventure. A polished, hand-painted isometric game prop seen in three-quarter view, centered with generous clear margins. Natural warm sunlight from the upper left, visibly faceted matte forms, slight painted surface patina, chunky shapes readable as a 48px inventory thumbnail. Transparent canvas, clean cutout edges, no environment, no drop shadow outside object, no text, no plaque or frame, no glow. Match the proportions and warm sandstone colors of handcrafted wooden bazaar props. Square composition. A short open dark-teal woven sack with a broad pale canvas cuff, spilling a small visible mound of fine pale ivory sand with hints of greenish turquoise grain. Clearly sand used in a glazier's kiln. Keep every visible sand grain within the silhouette mass. No glass shards or crystals.

</details>
