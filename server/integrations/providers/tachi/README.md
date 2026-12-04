# Tachi Signet survey escrow

The escrow locks two test tokens and releases them to the courier when the verifier submits both seals before expiry. The payer can refund the same job after its Signet deadline. The backend funds gas from the signing role’s VTXOs and checks the committed receipt and escrow state.

## Prepare and fund the roles

Set the following values in the ignored Lab environment file and restart with testnet mode enabled.

```dotenv
MUKAEB_TACHI_PAYER_KEY=
MUKAEB_TACHI_VERIFIER_KEY=
MUKAEB_TACHI_COURIER_ADDRESS=
MUKAEB_TACHI_EXPIRY_SECONDS=180
```

The payer and verifier are separate Signet VTXO owners. Use each owner’s 32-byte hex Schnorr key. For a Taproot wallet, use the tweaked output key that owns the funded VTXOs. The courier only needs a distinct EVM address. Fund the payer for deployment, approvals, escrow funding, and refunds. Fund the verifier for releases. Use only public addresses with faucets and retain the private keys in `.env.integrations.local`. [Tachi EVM funding guide](https://docs.tachibtc.com/evm/)

The official Tachi faucet asks a signed-in user for a public X post and its link. The public default-Signet faucet accepts a verified Taurus Vault address and batches Bitcoin test-sat requests without signing in. Check spendable, unlocked VTXOs for the signer’s x-only public key before relying on any faucet funds for contract gas. [Official Tachi faucet](https://faucet.tachibtc.com/signet) · [Default-Signet faucet](https://bitcoinsignetfaucet.com/) · [VTXO selection](chain.ts)

### Check funding from the command line

Run the helper from the repo root. `init` stages dedicated Signet keys and a courier address in `.integration-lab/funding-tachi.env`. It does not provision balances or configure the running Lab. Copy `MUKAEB_TACHI_PAYER_KEY`, `MUKAEB_TACHI_VERIFIER_KEY`, and `MUKAEB_TACHI_COURIER_ADDRESS` from that ignored file into `.env.integrations.local` without printing their values. When using the helper, keep the same payer and verifier in both files.

```sh
node scripts/fund-tachi-signet.mjs init
node scripts/fund-tachi-signet.mjs vault-address
node scripts/fund-tachi-signet.mjs deposit-status <btcTxid> [vout]
node scripts/fund-tachi-signet.mjs status
```

`vault-address` derives and verifies the payer’s Taurus Vault address. Use that public address for Bitcoin Signet funding. `deposit-status` checks the Bitcoin confirmation and Tachi daemon status for the specified output, with output zero as the default. `status` shows the spendable VTXOs for each signing role. A deposit can be `claimable` before the ledger gives the owner a spendable VTXO. The installed `registerVault` builder requires an existing ledger input for the open fee. The First VTXO guide demonstrates the regtest workflow. [Funding helper](../../../../scripts/fund-tachi-signet.mjs) · [Vault API](https://docs.tachibtc.com/vault/api/#registervaultoptions) · [First VTXO guide](https://docs.tachibtc.com/vtxo-quickstart/)

For an already confirmed vault outpoint that still has zero spendable VTXOs, ask the Tachi team for its supported Signet claim procedure. To unblock the escrow test independently, request 5,000 test sats in unlocked Tachi Signet VTXOs for the payer’s public `pubKey` from `status`. A funded Signet Tachi wallet can make the same ledger transfer. Share only public outpoints and the public payer key. [Tachi EVM funding guide](https://github.com/tachibtc/tachi-sdk-go/blob/main/docs/EVM_CONTRACTS.md#3b-make-sure-the-wallet-has-free-vtxos) · [Tachi builders chat](https://t.me/+hyoDQk1mUxxjMTgy)

After the payer has enough unlocked Tachi VTXOs, the helper can top up the verifier to 1,500 test sats while preserving at least 2,500 for the payer. The transfer is recorded before broadcast. Use `reconcile` with the Tachi transaction hash, or omit the hash to use the saved transfer. Once both role balances are funded, restart the Lab with the configured roles.

```sh
node scripts/fund-tachi-signet.mjs fund-verifier
node scripts/fund-tachi-signet.mjs reconcile [tachiTxHash]
```

## Deploy and verify both outcomes

1. Start `npm run dev:lab -- --testnet --no-codex`. From a second terminal, run `npm run lab:operation -- setup tachi` and save the printed operation UUID. If setup reports **Pending**, pass that UUID to the same command to reconcile it. Check the two successful Signet deployments, copy the returned token and escrow addresses to `MUKAEB_TACHI_TOKEN` and `MUKAEB_TACHI_ESCROW`, and restart the Lab. The deployment issues test tokens to the payer.
2. Visit **Survey Courier** and select **Testnet**. Select **Sheltered trail** and **Accept delivery job**. The transaction funds a job with two test tokens. The Lab approves that amount first if needed.
3. Select **Walk the route**. Walk to the ridge and well marks and interact with both. Return to the courier and select **Deliver survey** before expiry. Check **Confirmed** and the explorer receipt. The on-chain result is **Released** and the two tokens go to the courier.
4. Accept a second delivery and leave it unfinished. Wait until the Signet block time reaches the displayed deadline, then select **Request refund**. Check **Confirmed** and the explorer receipt. The separate job should be **Refunded** with two tokens returned to the payer. The backend checks the network’s latest block time before submitting a release or refund.

If a funding, delivery, or refund operation is pending, use **Reconcile operation** on that request instead of opening a replacement job. [Escrow contract](../../../../contracts/tachi/src/SurveyEscrow.sol)

## Verified evidence

Foundry verified role checks, incomplete proof, expiry refund, and single settlement with `forge test --root contracts/tachi`. The official Signet RPC successfully simulated the Lab test token and escrow deployments.

A 10,000-sat faucet deposit to the payer’s Taurus Vault confirmed on Bitcoin Signet at block 333747, output zero. A 500,000-sat deposit from the official Tachi faucet to the same vault confirmed at block 333748, also at output zero. Tachi reported both deposits as `claimable` and unclaimed. The daemon reported bridge settlement as inactive, and both signing roles still had zero spendable VTXOs. Live escrow release and refund await spendable Tachi gas. [10,000-sat deposit](https://mempool.space/signet/tx/602e6eb47027be09e9ae3925c4a68cfe6638bbdf4ca7ed106047e0b0c894bf99) · [500,000-sat official faucet deposit](https://mempool.space/signet/tx/e273a2fb88ab4c3a69888ef798f7549e0365e29e6c3feeb75ed3149b2b370a4b)
