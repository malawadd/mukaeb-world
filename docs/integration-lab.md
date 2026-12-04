# Integration Lab

Use Node 24.22.1 or newer in that major for all providers, including Hedera. `npm run dev:lab` starts the local UI on port 5220 and its private backend on port 5221. From the title menu, save a character and select **Integration Lab**. Walk to a station and press **E**, or use the touch pad and the interaction button. The title menu and Saltglass Gate use the existing player save.

For the three-layer design, request and receipt lifecycle, and extension points, see the [Integration Lab architecture](integration-lab-architecture.md).

```sh
npm run dev:lab
npm run dev:lab -- --testnet
npm run dev:lab -- --testnet --profile-db
```

`--testnet` makes configured testnet stations available. An explicit station action starts an operation and the backend signs automatically after checking network, amount, and contract limits. `--profile-db` connects the game to a running SpacetimeDB using its existing `db` Vite mode. The Lab recognizes the character saved for that browser origin and profile mode. Use `--port` or `--api-port` to choose other loopback ports.

For local dialogue, sign in with `codex login` before starting the Lab. **Ask for advice** uses the installed Codex CLI, and testnet survey assessments can request a structured recommendation. The model receives only bounded scenario facts. Use `--no-codex` for deterministic tests. An unavailable model falls back to authored dialogue.

## Configure the testnets

Copy `.env.integrations.example` to the ignored `.env.integrations.local`. Only the Sepolia signer reads `WALLET_SECRET` from the existing `.env.local`. Use a dedicated funded test wallet, do not prefix wallet settings or API keys with `VITE_`, and restart the launcher after changing configuration.

| Station | Setup and test |
| --- | --- |
| ENS | Set `ENS_LAB_PARENT` to an owned ENSv2 Sepolia parent with a writable permissioned resolver. For an available test name, `ENS_LAB_REGISTER_PARENT=1` enables registration. Run the ENS setup command, then use both contact seals at the cartographer and check the resolved capability. [ENSv2 app development](https://docs.ens.domains/ensv2/tutorial-app-developers/) |
| Hedera | Supply the treasury and NPC account IDs and their DER private-key exports, plus a distinct supplier account ID. Fund the senders, assess a survey, and settle it to see both Mirror Node transaction receipts. [Hedera walkthrough](../server/integrations/providers/hedera/README.md) |
| Uniswap | The default Ethereum Sepolia pair is WETH and test USDC. Fund the signer with test ETH. An offer that clears the two-tile minimum can wrap WETH as needed, approve the exact input, and execute a swap. Other pairs must be configured to use a pool with liquidity. [Sepolia contracts](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-ethereum-deployments) |
| Tachi | Configure distinct Signet payer and verifier owners with funded VTXOs and a courier EVM address. Deploy the test contracts, then verify release on one job and refund on another. [Tachi walkthrough](../server/integrations/providers/tachi/README.md) |
| ParticleCS | Use the lab Sepolia wallet for the requester, and configure separate reviewer and executor keys plus a recovery address. Run setup, add the returned account and vault addresses, and restart. Check the rejection from the wrong role, then verify the authorized opening. [Bloxchain protocol](https://github.com/PracticalParticle/Bloxchain-Protocol) |

```sh
npm run lab:operation -- setup ens
npm run lab:operation -- setup tachi
npm run lab:operation -- setup bloxchain
```

Append a previous operation UUID to resume its setup rather than sending a second deployment. In game, **Reconcile operation** checks the recorded transaction before moving on. If a submission is uncertain, the Lab leaves it pending. Read results, simulated results, submitted operations, failed transactions, and confirmations have separate evidence. Fixtures never fund a real wallet.

## Local checks

```sh
npm run test:lab
forge test --root contracts/tachi
npm run check:lines
npm run build
```

With the fixture Lab running, set `MUKAEB_TEST_LAB=1` and `MUKAEB_TEST_ORIGIN=http://127.0.0.1:5220`, then run `npm run test:browser -- tests/integration-lab.spec.ts` to play all five interactions in both views.

## Testnet evidence

| Provider | Verified outcome |
| --- | --- |
| ENS | Registered `mukaeb-world-integration-lab-2026.eth` and published both contact records. The running Lab resolved the same two subnames and correctly distinguished their capabilities. [Parent registration](https://sepolia.etherscan.io/tx/0x387bdc3ff11923c25bd5edbb9c93a96e6b6d1907cfc60ea95c5fe967002789a0) · [Contact records](https://sepolia.etherscan.io/tx/0x1704793d2e35f7f78471a8cd8a4c47b29b14be54ba85d2e36f5edf369301ddef) |
| Hedera | Bought the full scan at Dustline Quartermaster in Chrome with a budget of 16 credits and a supply cost of five. Hedera Testnet confirmed both transfers. [0.016 HBAR income](https://hashscan.io/testnet/transaction/0.0.11733760-1796414051-514686359) · [0.005 HBAR expense](https://hashscan.io/testnet/transaction/0.0.11733787-1796414057-845374013) |
| Uniswap | Settled 0.0002 Sepolia WETH for 9.39756 test USDC through the Lab adapter. [Swap receipt](https://sepolia.etherscan.io/tx/0x05a687cae18af2e0840d85593eb87d3b01420aedcd8bdc3585ff87435695a131) |
| Tachi | Bitcoin Signet confirmed deposits of 10,000 sats at block 333747 and 500,000 sats at block 333748 to the same verified Taurus Vault. Tachi reported both deposits as claimable and unclaimed. Contract deployments were simulated on Signet, and release and refund passed in Foundry. The live escrow flow awaits spendable VTXOs. [10,000-sat deposit](https://mempool.space/signet/tx/602e6eb47027be09e9ae3925c4a68cfe6638bbdf4ca7ed106047e0b0c894bf99) · [500,000-sat deposit](https://mempool.space/signet/tx/e273a2fb88ab4c3a69888ef798f7549e0365e29e6c3feeb75ed3149b2b370a4b) · [Provider setup](../server/integrations/providers/tachi/README.md) |
| ParticleCS | Minted the official BasicAccount, deployed the vault, and verified wrong-role denial by reading the account at Sepolia block 12271365. The allowed execution emitted `VaultOpened` at block 12271366. [Account mint](https://sepolia.etherscan.io/tx/0x01b528e3e277cfaaa512e397c91c2b3adc56842fad1c911cd9149dc60bf5ad96) · [Role grants](https://sepolia.etherscan.io/tx/0x2daa3663b2f86352b5fb2fc19412bb0a5cf84436cf31d4a2afe77edbc83c9c89) · [Vault opening](https://sepolia.etherscan.io/tx/0x3d74d1b2a5e75ea8a7bd371e25178e05d97510c51eacdac9689089ae76c30442) |
