# Caravan Exchange demo cues

Aim for about three minutes of human narration. Start in the square and follow one storm filter from the empty shelf to the caravan. Keep the game in view between receipts.

| Time | Show | Say |
| --- | --- | --- |
| 0:00–0:20 | A saved Mukaeb walks to the Glasswind outfitter. The filter shelf is empty. | “Mukaeb World is a desert adventure with local shops and money. A storm has grounded the caravan, and Glasswind has the part we need.” |
| 0:20–0:55 | Ask for a filter, request procurement, then show the worker’s explanation and confirmed Hedera trade. Show the crate appear and the stock count rise. | “The outfitter’s worker reads live SaucerSwap quotes and weighs the orders against its reserve. It chose this lot and paid from its own Hedera testnet account. The verified SAUCE credit is what unlocks the stock.” |
| 0:55–1:35 | Walk to the bank, quote and sign an exchange, then show the Uniswap pool receipt. Switch to 3D with the counter open. | “We earned Windscar Marks, but Glasswind takes Seals. Both are town currencies on Sepolia. The bank quotes through Uniswap v4, and my wallet approves the swap. The Seals stay in my wallet.” |
| 1:35–2:05 | Accept the outfitter’s offer with the connected wallet. Show confirmed checkout and hand the filter to the freight keeper. | “This sale pays the outfitter directly. The game waits for confirmation before giving me the filter. Now the caravan can leave.” |
| 2:05–2:35 | Claim the spare stall, put a carried salt crate on the shelf, assign a clerk, and show a second account’s purchase. | “Players can run their own shops. My clerk offers the crate for the price I set, and the next buyer pays my wallet.” |
| 2:35–2:55 | Close on the guarded counter’s reserve rule or its separate receipt. | “Towns can choose an open exchange or protect their own reserve with the guarded pool. Each counter quotes from its own liquidity.” |

The 2:47 local review at `.evidence/trading/caravan-exchange-review.mp4` opens with a silent fixture run and ends with a labeled testnet ledger capture. The closing footage shows the confirmed Hedera decision and trade, both Uniswap exchanges, and both wallet checkouts. Capture the guarded pool’s refusal separately if illustrating the reserve cap. Add human narration and keep the final recording between two and four minutes at 720p or higher. [ETHGlobal submission guide](https://ethglobal.com/events/agenticmarkets/info/details)

To reproduce the silent review, start the fixture Lab with a fresh `MARKET_DATA_DIRECTORY` and point Chromium at that origin.

```powershell
$env:MUKAEB_TEST_ORIGIN = 'http://127.0.0.1:5220'
$env:MUKAEB_TEST_MARKET = '1'
$env:MUKAEB_RECORD_MARKET = '1'
npm run test:browser -- tests/caravan-exchange.spec.ts --grep 'runs a market shift' --output=.evidence/trading/caravan-review
```
