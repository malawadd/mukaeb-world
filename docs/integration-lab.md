# Integration Lab

Use Node 24.22.1 or newer in that major for all providers, including Hedera. `npm run dev:lab` starts the local UI on port 5220 and its private backend on port 5221. From the title menu, save a character and select **Integration Lab**. Walk to a station and press **E**, or use the touch pad and the interaction button. The title menu and Saltglass Gate use the existing player save.

```sh
npm run dev:lab
npm run dev:lab -- --testnet
npm run dev:lab -- --testnet --profile-db
```

`--testnet` makes configured testnet stations available. An explicit station action starts an operation and the backend signs automatically after checking network, amount, and contract limits. `--profile-db` connects the game to a running SpacetimeDB using its existing `db` Vite mode. The Lab recognizes the character saved for that browser origin and profile mode. Use `--port` or `--api-port` to choose other loopback ports.

For local dialogue, sign in with `codex login` before starting the Lab. **Ask NPC** uses the installed Codex CLI and testnet survey assessments can request a structured recommendation. No wallet information enters the model prompt. Use `--no-codex` for deterministic tests. An unavailable model falls back to authored dialogue.

## Configure the testnets

Copy `.env.integrations.example` to the ignored `.env.integrations.local`. Only the Sepolia signer reads `WALLET_SECRET` from the existing `.env.local`. Use a dedicated funded test wallet, do not prefix wallet settings or API keys with `VITE_`, and restart the launcher after changing configuration.

| Station | Setup and test |
| --- | --- |
| ENS | Set `ENS_LAB_PARENT` to an owned ENSv2 Sepolia parent with a writable permissioned resolver. For an available test name, `ENS_LAB_REGISTER_PARENT=1` enables registration. Run the ENS setup command, then use both contact seals at the cartographer and check the resolved capability. [ENSv2 app development](https://docs.ens.domains/ensv2/tutorial-app-developers/) |
| Hedera | Supply the treasury and NPC account IDs and their DER private-key exports, plus a distinct supplier account ID. Fund the first two with test HBAR. Assess a profitable survey and settle it to see both Mirror Node transaction receipts. [Hedera testnet portal](https://portal.hedera.com/) |
| Uniswap | The default Ethereum Sepolia pair is WETH and test USDC. Fund the signer with test ETH. An offer that clears the two-tile minimum can wrap WETH as needed, approve the exact input, and execute a swap. Other pairs must be configured to use a pool with liquidity. [Sepolia contracts](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-ethereum-deployments) |
| Tachi | Configure distinct Signet payer and verifier keys with funded VTXOs and a courier EVM address. Run the Tachi setup command, enter its returned token and escrow addresses into the environment file, and restart the Lab. Verify acceptance on a delivery with both seals. Open a second job and wait for its deadline to verify refund. The official faucet requires sign-in. [Tachi EVM setup](https://docs.tachibtc.com/evm/) · [Signet faucet](https://faucet.tachibtc.com/signet) |
| ParticleCS | Use the lab Sepolia wallet for the requester, and configure separate reviewer and executor keys plus a recovery address. Run setup, add the returned account and vault addresses, and restart. Check the rejection from the wrong role, then verify the authorized opening. [Bloxchain protocol](https://github.com/PracticalParticle/Bloxchain-Protocol) |

```sh
npm run lab:operation -- setup ens
npm run lab:operation -- setup tachi
npm run lab:operation -- setup bloxchain
```

Append a previous operation UUID to resume its setup rather than sending a second deployment. In game, **Reconcile operation** checks the recorded transaction before moving on. If a submission is uncertain, the Lab leaves it pending. Read results, simulated results, submitted operations, failed transactions, and confirmations have separate evidence. Fixtures never fund a real wallet.

## Integration boundaries

The game owns movement, proximity, and scenario progress. Compatibility code turns station actions into the typed Lab operations. The backend owns provider calls, signing, and a local SQLite journal under `.integration-lab/`. Both Pixi renderers consume the same Lab state. The SQLite journal records operations and testnet receipts separately from player profiles. Mainnet destinations are unavailable in the Lab.

To give a new NPC an existing capability, add its location to the [Lab scene](../src/integration-lab/labWorld.ts) and call the relevant [station action](../src/integrations/contracts.ts) from its dialogue. For a new service, implement the [provider interface](../server/integrations/provider.ts) and add its input validation, fixture result, and testnet probe. A hosted dialogue runner can implement the same [model interface](../server/integrations/model.ts).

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
| Hedera | Verified the receipt reader against an existing public Mirror Node transfer. Sending the Lab's income and expense needs funded treasury and NPC accounts. [Provider setup](../server/integrations/providers/hedera/README.md) |
| Uniswap | Settled 0.0002 Sepolia WETH for 9.39756 test USDC through the Lab adapter. [Swap receipt](https://sepolia.etherscan.io/tx/0x05a687cae18af2e0840d85593eb87d3b01420aedcd8bdc3585ff87435695a131) |
| Tachi | Simulated deployment of the actual token and escrow bytecode on Signet and verified acceptance and refund locally in Foundry. Signed Signet operations need funded payer and verifier VTXOs. [Provider setup](../server/integrations/providers/tachi/README.md) |
| ParticleCS | Minted the official BasicAccount, deployed the vault, and verified wrong-role denial by reading the account at Sepolia block 12271365. The allowed execution emitted `VaultOpened` at block 12271366. [Account mint](https://sepolia.etherscan.io/tx/0x01b528e3e277cfaaa512e397c91c2b3adc56842fad1c911cd9149dc60bf5ad96) · [Role grants](https://sepolia.etherscan.io/tx/0x2daa3663b2f86352b5fb2fc19412bb0a5cf84436cf31d4a2afe77edbc83c9c89) · [Vault opening](https://sepolia.etherscan.io/tx/0x3d74d1b2a5e75ea8a7bd371e25178e05d97510c51eacdac9689089ae76c30442) |
