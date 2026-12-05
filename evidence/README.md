# Check the sample evidence

The [sample timeline](sample/events.json) shows the three refund requests, their decisions, and the replay. The [sample ledger](sample/ledger.json) shows two simulated payments, including the manager’s $600 approval. Both files are from the default workshop scenario.

From the checkout root:

```sh
npm run verify:evidence
```

The script uses the separate [demo signing public key](demo-signing-public.pem) to verify the detached signature on [the manifest](sample/manifest.json). It then checks the SHA-256 digest of each listed file. A changed signed file fails verification. Run `npm test` to see the modified-file and wrong-key checks.

This fixture uses a workshop-only format and key. The signature lets you check the integrity of the sample bytes against the key shipped in this repository. The sample ledger is fictional. For evidence exported from a VeriProof deployment, use the [product verifier and a key from your deployment operator](https://docs.veriproof.app/guides/blockchain-verification/).
