# Hedera survey settlement

The quartermaster uses the Hedera Agent Kit to build frozen testnet transfer bytes. The Lab signs the player’s explicit purchase with the configured test accounts. The first transfer pays the NPC for the survey. The second pays the supplier for the selected scan. One lab credit maps to 0.001 test HBAR. The server checks affordability and caps the fee on both transfers.

Set these values in the ignored Lab environment file and restart with testnet mode enabled.

```dotenv
MUKAEB_HEDERA_TREASURY_ID=
MUKAEB_HEDERA_TREASURY_KEY=
MUKAEB_HEDERA_NPC_ID=
MUKAEB_HEDERA_NPC_KEY=
MUKAEB_HEDERA_SUPPLIER_ID=
```

Use three distinct testnet accounts. The treasury and NPC keys must be DER-encoded private keys. The supplier only needs a valid receiving account. Fund the treasury for the purchase and the NPC for any fee its income will not cover. Use the Hedera testnet portal or its faucet. [Hedera testnet faucet](https://portal.hedera.com/faucet)

Open the quartermaster in the Lab, select **Testnet**, assess an affordable survey, then select **Buy survey**. Success shows separate HashScan receipts for income and expense verified by Mirror Node. If a receipt is pending, retry the same Lab operation. The server checks the recorded transfer ID before continuing.

During development, the receipt verifier checked an existing public testnet transfer. The repo’s Sepolia wallet alias had no testnet Hedera account. The official faucet required browser verification. Local policy and receipt reconciliation tests passed. A funded two-transaction Lab run remains pending account setup.
