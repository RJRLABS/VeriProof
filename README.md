# VeriProof workshops

Follow a proposed agent action from its policy result to the record in the application that owns the action. The workshops run locally with fictional records and require no service accounts, credentials, or runtime downloads.

| I want to… | Start here |
| --- | --- |
| Practice reviewing a proposed determination | Run the [Copilot Studio workshop](workshops/copilot-studio/README.md). Follow fictional prior authorization requests through policy, review, and the application record. |
| Test an approved change and a replay | Run the [refund workshop](workshops/refund-approval/README.md). Change the policy and check how often the ledger records a payment. Prefer the browser? Open the [refund simulator](https://veriproof.app/simulators/refund-support/). |
| Verify an evidence sample | Follow the [signed refund evidence exercise](evidence/README.md). Verify the files and reconcile the timeline with the ledger. |
| Connect my own test agent | Use the [Copilot Studio sandbox checklist](guides/copilot-studio-sandbox.md), the [Development Gateway checklist](guides/development-gateway.md), or the [LangGraph tutorial](https://docs.veriproof.app/training/developer/govern-a-real-agent). |
| Find training for my role | Open the [Learning Center](https://learn.veriproof.app/learn) or read about [VeriProof Certification](https://learn.veriproof.app/certification). |

## Quick start

1. On GitHub, select **Code > Download ZIP** and extract the archive. If you use Git, run `git clone https://github.com/RJRLABS/VeriProof.git` instead.
2. Open a terminal in the extracted or cloned folder that contains `package.json`.
3. Run `node --version` and `npm --version`. Use Node.js 22 or later and confirm npm prints a version.
4. Run the command for the workshop you chose.

```sh
npm run workshop:copilot-studio
npm run workshop
```

Each run starts with fresh fictional records. The default refund run records two simulated payments. Its signed snapshot is included in the checkout.

```sh
npm run verify:evidence
npm test
```

The first command checks the signed refund files. The second runs the tests for both workshops and the evidence verifier.

See [support](SUPPORT.md) for workshop issues and customer support.

## License

The code in this repository is available under the [MIT License](LICENSE). The VeriProof SDKs that your own agent installs are separate, and the VeriProof SDK License Agreement covers them.
