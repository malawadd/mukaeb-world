# Story certificate issuer

SpacetimeDB records the signing, advances the chapter, and exposes the issuance queue to the configured worker identity. The worker writes the opaque seal to the ENS text record `mukaeb.seal` under the studio-controlled parent and confirms the result by reading the record at the transaction’s block. The displayed character name, terms acceptance, and profile identifiers stay in the save. The ENS handle and seal text are public. [ENSv2 subnames and permissions](https://docs.ens.domains/ensv2/subnames/)

## Worker tests

The offline worker tests use Node 24 and stub transaction publication.

```powershell
node --experimental-sqlite node_modules/vitest/vitest.mjs run server/story
```

## Sepolia deployment

1. Use a separately scoped, funded signer and a controlled ENS parent with its own ENSv2 Permissioned Resolver. Grant the signer the setter permission for `mukaeb.seal` only, following the deployed resolver’s ABI. Keep the parent ownership and resolver administration with the studio operator. A test label can use the `story-qa-` prefix.
2. Supply the matching `sepolia` mode, parent, approved certificate terms, and dedicated public service identity when publishing the SpacetimeDB module. Obtain the matching SpacetimeDB login token for the worker.
3. Supply the settings below via the service’s secret store and start the worker. The signing key and journal key must be different. Keep the journal on a durable local filesystem and dedicate the signer to this process. Share the journal between any same-machine worker replicas using that signer. Use a single machine per signer to keep the issuer lease and fee budget in effect.

SpacetimeDB CLI 2.17 reads the declared module variables from the publishing shell. Use `--env-only` with the same database and server to update values on an existing deployment without uploading the module. Unspecified values are preserved. The worker login token and Ethereum signing key belong in the worker environment.

```powershell
$env:MUKAEB_STORY_DB_MODE = 'sepolia'
$env:MUKAEB_STORY_DB_PARENT = '<controlled-sepolia-parent.eth>'
$env:MUKAEB_STORY_DB_WORKER_IDENTITY = '<public-worker-identity>'
$env:MUKAEB_STORY_DB_TERMS_VERSION = '<approved-terms-version>'
$env:MUKAEB_STORY_DB_TERMS_TEXT = '<approved-certificate-terms>'
spacetime publish mukaeb-story-sepolia --server http://127.0.0.1:3270 --module-path spacetimedb --no-config --delete-data=never
```

| Worker setting | Value |
| --- | --- |
| `STORY_ENS_NETWORK` | `sepolia` |
| `STORY_ENS_PARENT` | The controlled ENS parent, matching the database policy |
| `STORY_ENS_RESOLVER` | The pinned Permissioned Resolver address |
| `STORY_ENS_RPC_URL` | The HTTPS chain RPC |
| `STORY_ENS_SIGNER_KEY` | The scoped signer’s hex private key, including its `0x` prefix |
| `STORY_ENS_JOURNAL_KEY` | A separate 32-byte encryption key as 64 hex characters |
| `STORY_ENS_JOURNAL_PATH` | Durable SQLite path, default `.story-worker/journal.sqlite` |
| `STORY_ENS_HOURLY_LIMIT` | Maximum new signed transactions per hour, default `12` |
| `STORY_ENS_FEE_CAP_GWEI` | Maximum EIP-1559 fee per gas in gwei, default `25` |
| `STORY_DB_URL` | The SpacetimeDB URI |
| `STORY_DB_NAME` | The database name |
| `STORY_DB_WORKER_IDENTITY` | The public service identity trusted by the deployed module |
| `STORY_DB_WORKER_TOKEN` | The service identity’s private login token |

```powershell
node --experimental-sqlite --import tsx server/story/start.ts
```

Use the same journal and encryption key after a restart. If submission times out, the worker reconciles the saved transaction hash and reuses the original signed transaction. Unavailable RPCs or database connections leave the operation pending for retry. A submitted operation whose journal or signer was lost needs operator reconciliation so its nonce and transaction can be recovered.

The worker verifies Ethereum Sepolia’s chain ID, the configured resolver, and the signer’s `mukaeb.seal` resource. The signer needs only the `ROLE_SET_TEXT` bit on that resource and zero roles on the resolver’s root. The existing Integration Lab resolver uses a separate signer and namespace.
