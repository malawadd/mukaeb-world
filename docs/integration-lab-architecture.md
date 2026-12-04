# Integration Lab architecture

The Integration Lab lets an NPC or game scenario request a provider operation without coupling gameplay to an SDK, a wallet, or a renderer. **Fixture** mode runs the scenario against local rules. **Testnet** mode runs the configured provider on its supported network. The browser uses the same action and result types in both modes.

```mermaid
flowchart TD
    World[Shared Lab world and controls] --> Station[NPC dialogue and scenario rules]
    World --> Pixi[2.5D and 3D renderers]
    Station --> Client[Typed operation hook]
    Client --> API[Same-origin Vite proxy and local API]
    API --> Runtime[Validation and operation runtime]
    Runtime <--> Journal[SQLite operation and receipt journal]
    Runtime --> Fixture[Fixture rules]
    Runtime --> Provider[Testnet provider and local signer]
    Provider <--> Chain[Testnet SDK, RPC, or Mirror Node]
    Runtime --> Model[Optional Codex dialogue]
```

## Layer boundaries

| Layer | What it owns |
| --- | --- |
| Game | Movement, proximity, station panels, courier seals, and scenario progress. Both Pixi views render the same Lab scene state. Switching the camera preserves the open station and leaves in-flight operations alone. [Lab scene](../src/integration-lab/labWorld.ts) · [Lab screen](../src/integration-lab/IntegrationLab.tsx) |
| Compatibility | The station panel turns a player action into a typed request. For example, **Buy survey** sends `hedera/settle` with the previous assessment ID. The client polls active operations, restores recent history from tab session storage, and renders the mode, status, and evidence returned by the server. [Operation contract](../src/integrations/contracts.ts) · [Browser client](../src/integration-lab/useLabOperations.ts) |
| Foundation | The local backend validates input, enforces prerequisite results, dispatches fixtures or provider adapters, and records results and per-step checkpoints. Provider adapters handle SDKs, signing, network calls, and receipt verification. [Runtime](../server/integrations/runtime.ts) · [Provider interface](../server/integrations/provider.ts) |

The Lab entry is available in the local `dev:lab` launcher after a character is saved. The normal adventure uses the existing browser or SpacetimeDB profile adapter. The Lab journal is separate from both profile stores. [App routing](../src/App.tsx) · [Lab launcher](../scripts/dev-lab.mjs)

## Local API and operation lifecycle

The browser calls `/api/integrations` on the Vite origin. The launcher binds the API to `127.0.0.1` and gives the proxy a fresh access key. The backend rejects a different browser origin and uses a separate key for setup. Vite blocks access to environment files, the journal, and provider source. This is a local developer interface. [HTTP routes](../server/integrations/http.ts) · [Vite proxy](../vite.config.ts)

| Endpoint | Purpose |
| --- | --- |
| `GET /api/integrations/status` | Returns the displayed network, testnet availability, and configuration reason for each station. |
| `POST /api/integrations/operations` | Starts or resumes an operation. Returns its current record and canonical ID. |
| `GET /api/integrations/operations/{id}` | Reads progress and evidence for that operation. |
| `POST /api/integrations/setup` | Local CLI route for provision operations on ENS, Tachi, and Bloxchain. |

Every request has a UUID v4 `id`, a `mode`, a `station`, an `action`, and a bounded `input` for that action. The server rejects unknown fields and out-of-range values. Linked operations must come from the same station and mode and have the expected result. For example, a fixture survey assessment cannot authorize a testnet purchase. [Request validation](../server/integrations/requests.ts)

1. The server records the request and claims a worker lease. It queues network writes and applies a budget of twelve new write operations per station per hour. A repeated operation ID keeps its existing budget entry.
2. The provider saves transaction references and checkpoints around submission. A single game action can produce multiple network steps. A Hedera purchase settles income and expense separately, while a Tachi job can require token approval before escrow funding.
3. On an uncertain submission, the operation becomes **Pending**. **Reconcile operation** repeats the request with the same ID so the provider can look up the recorded reference. It does not automatically broadcast an uncertain step a second time. If two requests claim the same settlement, the server returns the canonical ID. Tachi release and refund share one claim per funded job.
4. The API persists the final outcome in `.integration-lab/operations.sqlite`. The browser displays recent history from the tab cache and keeps polling running or pending records. Preserve the journal when restarting the Lab. [Journal implementation](../server/integrations/store.ts) · [Operation display](../src/integration-lab/operationView.tsx)

`running` means a worker is active, `ready` means a read or assessment can be used, and `confirmed` means the operation completed in the selected mode. Fixture completions appear as **Simulated**. `denied` marks a rejected action or unmet rule, `blocked` marks a missing prerequisite or configuration, and `failed` marks an unsuccessful provider result. A receipt’s kind distinguishes a network read, a simulation, and a transaction reference. Use the operation status and the explorer outcome together when verifying settlement. [Operation contract](../src/integrations/contracts.ts)

## Signing and dialogue

- Testnet settlement requires the `--testnet` launcher flag, a configured provider, and an explicit player action. Dedicated testnet keys stay in the ignored environment files and signer code. The browser sends scenario selections and prior operation IDs. [Local setup](integration-lab.md#configure-the-testnets) · [Server initialization](../server/integrations/start.ts)
- Each adapter validates the expected chain or uses a dedicated testnet client. It controls destinations, quantities, and fees before submission. The journal’s transaction checkpoints are used to reconcile by reference. [Hedera signing](../server/integrations/providers/hedera/signing.ts) · [Tachi signing](../server/integrations/providers/tachi/chain.ts) · [Sepolia signing](../server/integrations/signing/sepolia.ts)
- **Ask for advice** and live Hedera assessments may call the signed-in `codex` CLI. The runner works from a temporary directory, filters environment variables, disables shell and application tools, and validates a small output schema. Dialogue gets a station, a beat, and optional budget and cost values. An unavailable runner falls back to authored dialogue or the assessment’s affordability rules. Start with `--no-codex` for deterministic testing. [Dialogue runner](../server/integrations/model.ts)

## Extend a station

1. Add the scenario control and use the shared Lab scene for any position or proximity logic. Keep provider decisions out of the 2.5D and 3D renderers. [Stations](../src/integration-lab/labWorld.ts) · [NPC panels](../src/integration-lab/IntegrationLab.tsx)
2. Define the request and result in the shared contract, and validate the input and prerequisite in the backend. Add deterministic fixture behavior for the same scenario. [Contract](../src/integrations/contracts.ts) · [Validation](../server/integrations/requests.ts) · [Fixtures](../server/integrations/fixtures.ts)
3. For a new provider, implement `status` and `run`, register it in the local server, and use `ProviderContext` to checkpoint writes and reconcile receipts. A hosted dialogue runner can replace the local CLI through `DialogueModel`. [Server initialization](../server/integrations/start.ts) · [Provider interface](../server/integrations/provider.ts) · [Model interface](../server/integrations/model.ts)
4. Test the fixture and rejected paths before a funded run. Record the exact testnet receipt or simulation type, including any unfinished operation. [Test commands and evidence](integration-lab.md#local-checks)
