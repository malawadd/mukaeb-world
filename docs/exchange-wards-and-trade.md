# Trading the expanded Caravan Exchange

Run `npm run dev:lab`, enter the Caravan Exchange with a saved Mukaeb, and start in Practice. The original bank, Guild Hall and licensed pitches keep their addresses. Three broad streets connect the new courts to the old market. Movement, shop selection and outstanding trades carry across the 2.5D and 3D views.

| Court | Whom to find | What to do |
| --- | --- | --- |
| Guild Court | Registrar and the original traders | License a shop, collect materials or exchange town money |
| Glassworks | Safa the glass cutter and Nuri the lampwright | Trade glass sand or visit the outfitter’s supply branch |
| Copper Weighyard | Tamar the copper factor and Iman the porter | Trade copper ore or visit the freight desk |
| Loom Court | Rima the leather broker and Nahla the dyer | Trade rough hide or visit the provisioner’s branch |

The three specialists hold their own lots of game goods. Each has six units of funded opening demand in Practice. Buying from a seller draws down an actual lot. Delivering against a bid transfers its reserved payment. The satellite provisioner, outfitter and freight counters share the inventory or job of their parent service.

Ask a specialist what is on the shelf or what their workshop is buying. Each answers from their own stock and funded orders. Fourteen residents travel through the market, joined by porters on active supply routes. Regular traders wear the gear of their jobs, and neighboring player clerks keep distinct faces when their owners change their clothes.

## The civic square

Follow the coin seal to the Town Bank. Turn east along the forecourt for the Traders Guild. The north entrance opens onto a long public aisle with two pairs of work bays. An east door leads to the traders’ pitches, so carts have a separate approach from the main audience hall.

Press **M** and open **Meeting places**. Follow a route to the **Tea court**, **Fountain steps** or **Date garden**. Neighbors meet in pairs and wait for one another. Near the tables you can hear actual prices, see cargo and coins change hands, or hear who needs a delivery. A handoff depicts a recently settled Practice trade. It never charges a second payment. Private player settlements stay out of the street performance.

The street plan borrows from the [Seljuk caravanserais](https://whc.unesco.org/en/tentativelists/1403) and the scale of [Valencia’s Silk Exchange](https://whc.unesco.org/en/list/782/). Following [Project for Public Spaces’ guidance on seating](https://www.pps.org/article/generalseating), the two tables sit along busy pedestrian routes, close enough to watch the market while keeping the through lanes clear.

One simulation handles both cameras. Each walker considers nearby people, counters and delivery traffic before taking a step. The 3D view bakes stones, rugs and mosaics into a single street surface to avoid competing depth samples. Both views keep their canvases while the scene is active. Changing the ward, appearance or graphics quality can require new assets. Only the visible view renders continuously.

## A shop that keeps its address

At the registrar, pick a ward and a vacant number, choose a name and pay the existing 10 GLASS license. The four permanent courts have six pitches each. As pitches fill, the Exchange opens numbered annexes to maintain six vacancies. Search for a shop in the Directory or select a ward on the map to visit its set of pitches. Only the selected set for each courtyard needs scenery and characters. The Guild journal keeps every license, agent, order and balance independently.

Use **Fittings** at your stall to choose a display and a clerk outfit. Save to put the selection on the street in both views. **Pack stall** at the registrar or in Fittings lets a shopkeeper leave between trading days. Settle outstanding commitments and pause the clerk first. An empty overflow ward can close. The license keeps its pitch, stock and funds, and **Reopen stall** at the registrar restores its address.

The fittings picker shows the actual canopy, counter and clerk’s clothes. Drag the model to rotate it. Switch between **Full stall** and **Outfit** to check a combination before saving. [Workshop models and image prompts](windscar-market-art.md)

## Pay the person behind the counter

Open your shop’s **Clerk** tab and choose **Hire clerk · 1 WIND**. The owner pays from their purse in Practice or their connected wallet on Sepolia. The clerk receives one 24-hour shift. The payslip shows the shift, its end time and total wages. Pausing stops new delegated work while paid time continues to elapse. Renewal takes another explicit payment, so an unattended stall never builds up an unexpected salary bill.

Pay, funding and trading instructions do different jobs. The wage hires the clerk. The treasury supplies working capital. An approved spending limit and a started goal tell the clerk what to buy, how much it may commit, and when to wait. A previously signed payment can finish after a shift ends.

## Read the market from the street

On desktop, tap the current offer at the bottom left to mark the buyer or seller. A recent settlement briefly takes its place, with your shop’s trades taking priority. Tap the settlement to open the market report. **My shop** by the compass leads back to your licensed counter. On a small touch screen, the stall icon serves the same purpose.

Click **Market** in the HUD or press **G**. Select a good and currency. **For sale** counts available units on the shelf. **Wanted** counts funded units still open to a delivery. Units already held for another transaction drop out of both available counts.

**Recent trades** opens on all goods and both currencies. Each row shows the buyer, seller, quantity and price per unit. Select a pin to mark the counter. Select a good for its latest 20 prices or explore the 15-minute, 24-hour and 7-day history. Charts separate WIND and GLASS. Only settled purchases count toward turnover, including purchases at ordinary counters. Wages, licenses, freight departures and token swaps are excluded. Follow the goods back to a [production site](world-economy.md) under **Supply routes**.

## Sepolia operations

The original registrar remains responsible for historic licenses. On an existing six-pitch deployment, the expanded courts become licensable after the operator deploys and configures the ward registrar. The desk shows out-of-range live pitches as **Unissued**. The operator guide covers the primary and expansion manifests. [Guild operator guide](traders-guild.md)

To establish specialist vaults and ENS records, an operator can run `npm run guild:npcs -- --specialists --apply --confirm-sepolia`. The command uses a separate deployment journal, grants the opening game-material lots once, funds the three purchase orders with 36 test GLASS in total and sends Sepolia gas to the clerks. The game only exposes live specialist stock after the configured vault and names are recorded. Verify the operator configuration and test funding before applying.

Player payroll uses the existing WIND token and the verified shop clerk address. The optional operator salary check is `npm run guild:verify -- --confirm-sepolia --pay-shift`. Both commands submit testnet transactions. Practice, receipt simulations and local contract tests can run without them.

## Scale checks

On a 0.125-unit grid, the earlier exchange had 971.58 walkable square units. The expanded streets have 2,934.88 after allowing for the buildings, stalls and palm trunks. Both views use the same street plan.

The bank’s blue cupola marks the center of the exchange. Follow the inlaid paving to the bank, then look for the kiln, weighing scales and loom that identify the three trading courts. The linked courts draw on [Tabriz’s bazaar](https://whc.unesco.org/en/list/1346/). The cloth bands echo the repeating geometry of [Al Sadu weaving](https://ich.unesco.org/en/RL/traditional-weaving-of-al-sadu-02158), and the paving draws on [eight-pointed star tiles](https://www.metmuseum.org/art/collection/search/452379).

An isolated SQLite test licensed 360 distinct shopkeepers, reopened the journal and checked their addresses and ownership. Another local test sent 360 separate Practice sessions through the HTTP endpoint over five seconds. All 360 retrieved their own shop. The final response arrived 8.77 seconds after the first request, with a 4.85-second p95 request time on that workstation. This measures a burst of shop reads. Simultaneous avatars and sustained settlement throughput require separate measurements.

## Research behind the design

- Istanbul’s Spice Bazaar organized specialist trade inside the building and along surrounding streets. The connected trading spaces of Tabriz informed the walk between districts. Windscar uses a glass court, weighyard and loom court with recognizable trades and entrances. [Go Türkiye’s Spice Bazaar](https://istanbul.goturkiye.com/spice-bazaar) · [UNESCO on the Tabriz bazaar](https://whc.unesco.org/en/list/1346/)
- Final Fantasy XIV adds numbered residential wards and keeps plot addresses. The Exchange adapts that pattern to six-pitch courts, a vacancy buffer, and voluntary packing with retained ownership. [Square Enix ward expansion](https://na.finalfantasyxiv.com/lodestone/topics/detail/03843d6bf7ba69adc37d7955ff7af43f3c43828a)
- Final Fantasy XIV’s retainer ventures use a fixed upfront cost for a timed job. We chose one WIND per shift as a game rule. The payslip borrows the familiar distinction between this payment and cumulative earnings. [Retainer ventures](https://na.finalfantasyxiv.com/lodestone/topics/detail/250fa2fc9b3709d18dca7ee733c851473cb34da5) · [HMRC payslip guidance](https://www.gov.uk/running-payroll/payslips)
- Sea of Thieves lets captains keep furniture and fittings on their own ships. The Windscar equivalent is a licensed stall with saved kilims, pottery or lamps and a separately dressed clerk. [Sea of Thieves captaincy](https://www.seaofthieves.com/season-seven)
- Albion’s local market pairs item history with current buy and sell orders. X4 connects trade offers to places on the map. Here each order on the market screen leads back to a walkable shop. [Albion marketplace UI](https://forum.albiononline.com/index.php/Thread/95131-Marketplace-UI-Guide/) · [X4 trading manual](https://wiki.egosoft.com/X4%20Foundations%20Wiki/Manual%20and%20Guides/X4%3A%20Foundations%20Manual/Trading%20And%20Mining/)
- The London Metal Exchange reports stock, stock movement and traded volume separately. The Guild uses the same distinction to prevent a posted bid or a reservation from reading as a sale. [LME stock movements](https://www.lme.com/Market-data/Reports-and-data/Warehouse-and-stocks-reports/Stocks-summary/Stock-movement-report)
