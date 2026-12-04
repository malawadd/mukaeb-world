# Hedera survey settlement

The quartermaster uses the Hedera Agent Kit to build frozen testnet transfer bytes. The Lab signs the player’s explicit purchase with the configured test accounts. The first transfer pays the NPC for the survey. The second pays the supplier for the selected scan. One Lab credit maps to 0.001 test HBAR. The server checks affordability and caps the fee on both transfers.

## Prepare the roles

Set these values in the ignored Lab environment file and restart with testnet mode enabled.

```dotenv
MUKAEB_HEDERA_TREASURY_ID=
MUKAEB_HEDERA_TREASURY_KEY=
MUKAEB_HEDERA_NPC_ID=
MUKAEB_HEDERA_NPC_KEY=
MUKAEB_HEDERA_SUPPLIER_ID=
```

Use three distinct testnet accounts. The treasury funds the purchase and the NPC pays for the scan. Both senders need their DER-encoded private keys. The supplier only needs a receiving account ID. Keep private keys in `.env.integrations.local` and enter only public account information into a faucet.

The public faucet offers 10 test HBAR to a Hedera testnet ID or EVM address. Enter the public address, complete the browser reCAPTCHA, and select **Confirm**. The top-up works without a sign-in. To obtain a testnet account and its key pair through the Developer Portal, register or sign in to the portal. An existing funded testnet account can also pay for the creation of additional roles. [Hedera faucet](https://portal.hedera.com/faucet) · [Developer Portal registration](https://portal.hedera.com/register/) · [Hedera account creation](https://transactiontool.hedera.com/accounts/creating-a-new-account)

## Verify a live purchase

1. Start with `npm run dev:lab -- --testnet --no-codex` for a deterministic assessment. Visit **Dustline Quartermaster** and select **Testnet**.
2. Use a budget of **16** and a supply cost of **5**, then select **Assess survey**. The full scan should show 16 credits of income and five of expense. The assessment reads the NPC balance from Mirror Node.
3. Select **Buy survey**. The Lab sends 0.016 test HBAR from treasury to NPC, then 0.005 test HBAR from NPC to supplier. Check that the station shows **Confirmed** and two transaction links. In HashScan, check the **Testnet** network, success, recipient, and amount for each transfer.
4. If a receipt is pending, select **Reconcile operation** on the original purchase. The server checks the recorded transfer ID before continuing. If income confirmed and expense is pending, keep the same operation so the treasury payment is not repeated.

## Verified testnet purchase

The Chrome purchase under operation `fb00aa21-9ffd-494d-8cab-69b9a2449b01` selected the full scan with a budget of 16 credits and a supply cost of five. The testnet funding flow required no sign-in. Hedera Mirror Node returned `SUCCESS` for both transfers. [0.016 HBAR treasury-to-NPC receipt](https://hashscan.io/testnet/transaction/0.0.11733760-1796414051-514686359) · [0.005 HBAR NPC-to-supplier receipt](https://hashscan.io/testnet/transaction/0.0.11733787-1796414057-845374013)
