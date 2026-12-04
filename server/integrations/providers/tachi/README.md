# Tachi Signet survey escrow

The escrow locks two test tokens and releases them to the courier when the verifier submits both seals before expiry. The payer can refund the same job after its Signet deadline. The backend funds gas from the signing role’s VTXOs and checks the committed receipt and escrow state.

Set the following values in the ignored Lab environment file and restart with testnet mode enabled.

```dotenv
MUKAEB_TACHI_PAYER_KEY=
MUKAEB_TACHI_VERIFIER_KEY=
MUKAEB_TACHI_COURIER_ADDRESS=
MUKAEB_TACHI_EXPIRY_SECONDS=180
```

The payer and verifier are separate Signet VTXO owners. Use each owner’s 32-byte hex Schnorr key. For a Taproot wallet, use the tweaked output key that owns the funded VTXOs. The courier only needs a distinct EVM address. Fund the payer for deployment, approvals, funding, and refunds. Fund the verifier for releases. [Tachi EVM funding guide](https://docs.tachibtc.com/evm/) · [Tachi Signet faucet](https://faucet.tachibtc.com/signet)

Run `npm run lab:operation -- setup tachi` once. Copy the returned token and escrow addresses to `MUKAEB_TACHI_TOKEN` and `MUKAEB_TACHI_ESCROW` and restart the Lab. The deployment issues its test tokens to the payer. Accept and complete one survey for a release receipt, then accept a second survey and allow it to expire before requesting a refund.

Foundry verified role checks, incomplete proof, expiry refund, and single settlement with `forge test --root contracts/tachi`. The official Signet RPC also successfully simulated the Lab test token and escrow deployments. The funded end-to-end run remains pending dedicated VTXOs. The official faucet requires sign-in to claim.
