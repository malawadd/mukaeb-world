# Guild freight quotes

The Guild Freight Desk publishes a routing estimate that your clerk can buy for 0.01 test USDC. The quote is recorded on the shop's file. It has no effect on town coin balances, material inventory, or trade volume.

In Practice, buy a stall, approve a mandate that resumes its clerk, and choose **Freight quote**. The clerk returns the sample estimate without signing or using a network. Repeating the request returns the saved quote for 24 hours.

## Base Sepolia setup

1. Create two dedicated test wallets. Configure `GUILD_FREIGHT_PAYER_KEY` as the Guild's test USDC payer and `GUILD_FREIGHT_RECIPIENT` as the Freight Desk's receiving address. Supply the variables to the Lab backend or put them in the ignored `.env.integrations.local`. Local verification can also use the ignored `.integration-lab/guild-freight.env` as a fallback. Keep the receiving wallet's key out of the app configuration.
2. Send Base Sepolia test USDC to the payer using the Circle faucet. The payment facilitator sponsors gas. The payer needs a balance of at least `0.01` test USDC. [Circle faucet](https://faucet.circle.com/) · [Circle USDC addresses](https://developers.circle.com/stablecoins/usdc-contract-addresses)
3. Start `npm run dev:lab -- --testnet`. Set `BASE_SEPOLIA_RPC_URL` if the public Base endpoint is rate-limited. The backend checks the RPC chain ID against `84532`. [Base testnet funding](https://docs.base.org/get-started/get-funds)
4. Open the Guild in Testnet, sign in with the stall owner's Sepolia wallet, and make sure the clerk is active. Request a quote at the shop. The confirmed quote links to the Base Sepolia receipt. The stall owner's wallet signs no x402 payment. The dedicated Guild payer signs the EIP-3009 authorization.

## Discovery and settlement

- `GET /api/market/guild/discovery/resources` lists the Freight Desk in the local Bazaar-compatible catalog. Development routes use the existing Lab proxy. They appear when Testnet and the payer configuration are enabled. [Bazaar specification](https://github.com/x402-foundation/x402/blob/main/docs/extensions/bazaar.mdx)
- `GET /api/market/guild/freight-quote` sends HTTP 402 and `Payment-Required`. The clerk checks the exact endpoint, payee, Base Sepolia USDC asset, price, and `exact` payment scheme. It then submits `Payment-Signature` containing a one-use EIP-3009 authorization. The server verifies the signature and uses the public x402.org facilitator to relay it. [EVM exact scheme](https://github.com/x402-foundation/x402/blob/main/specs/schemes/exact/scheme_exact_evm.md) · [Facilitator networks](https://x402.org/facilitator/supported)
- The backend journals the authorization before transmitting it, and checks the USDC `AuthorizationUsed` and exact `Transfer` events in the same successful Base Sepolia receipt. It returns the quote and a `Payment-Response` header. An interrupted request resumes the original nonce. The backend can abandon it only after a safe block passes the authorization deadline and the token contract reports the nonce unused. A confirmed quote starts a rolling 24-hour limit per shop.

Use `npm run test:market` for the fixed-price policy, signature, receipt checks, Practice cooldown, and restart recovery tests. Live receipts appear in the Guild shop's quote panel.

The Base Sepolia verification paid exactly 0.01 test USDC with the public x402 facilitator. The Circle USDC receipt records the transfer and the matching EIP-3009 authorization use. Retrying from the isolated verification shop returned that same receipt. [Confirmed freight quote](https://sepolia.basescan.org/tx/0xb3beb1999b3e2fdd447d7fceb748a1966b5802bf7cf18b09c52a1c779fdb7f9a)
