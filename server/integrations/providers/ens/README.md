# ENS contact seals

Use an ENSv2 parent on Ethereum Sepolia. Set `ENS_LAB_PARENT` in `.env.integrations.local` and put the test owner's wallet in `.env.local` under `WALLET_SECRET`. Under a parent that uses a writable Permissioned Resolver, the Lab publishes wildcard records for `storm-scout` and `supply-runner`. These names share their parent's resolver. They do not need separate subname tokens.

With the local Lab running in testnet mode, run `npm run lab:operation -- setup ens`. For a new available second-level Sepolia `.eth` name, set `ENS_LAB_REGISTER_PARENT=1` to also deploy its resolver and register it using ENS's openly mintable Sepolia MockUSDC. Setup may pause for the ENS commitment to mature. Run the same command with the printed operation ID to resume. Keep the configured name and signer fixed while it runs.

Optional `ENS_STORM_ENDPOINT` and `ENS_SUPPLY_ENDPOINT` supply ENSIP-26 display records. The Lab uses the declared capability as a gameplay clue and does not invoke the endpoint. It uses on-chain resolution with off-chain CCIP Read disabled.

Live verification registered `mukaeb-world-integration-lab-2026.eth`, set both records, and resolved each subname with its distinct capability. [Parent registration](https://sepolia.etherscan.io/tx/0x387bdc3ff11923c25bd5edbb9c93a96e6b6d1907cfc60ea95c5fe967002789a0) · [Resolver updates](https://sepolia.etherscan.io/tx/0x1704793d2e35f7f78471a8cd8a4c47b29b14be54ba85d2e36f5edf369301ddef)
