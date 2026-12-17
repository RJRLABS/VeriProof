# VeriProof workshops

VeriProof checks proposed AI agent actions against your organization's rules, routes exceptions to authorized reviewers, and records what the application reports doing. The local workshops use fictional records so you can follow those events without an account. Learn more at [VeriProof](https://veriproof.app/).

Practice in your browser with [Salesforce Agentforce](https://learn.veriproof.app/learn/agentforce) or [Microsoft Copilot Studio](https://learn.veriproof.app/learn/copilot-studio).

| I want to… | Start here |
| --- | --- |
| Trace an Agentforce refund | Run the [offline Agentforce workshop](workshops/agentforce/README.md). Match a $600 approval to the processor receipt before you reply to the customer. |
| Build an Agentforce action in my own org | Use the [Salesforce Case starter](workshops/agentforce/build/README.md) to check a priority change and verify the saved record. |
| Practice reviewing a proposed determination | Run the [offline Copilot Studio workshop](workshops/copilot-studio/README.md). Follow fictional prior authorization requests through policy, review, and the application record. Allow about 5 minutes after installing Node.js. |
| Test an approved change and a replay | Run the [refund workshop](workshops/refund-approval/README.md). Change the policy and check how often the ledger records a payment. Prefer the browser? Open the [refund simulator](https://veriproof.app/simulators/refund-support/). |
| Verify an evidence sample | Follow the [signed refund evidence exercise](evidence/README.md). Verify the files and reconcile the timeline with the ledger. |
| Test a draft rule from Copilot Studio | [Connect your agent over MCP and test a draft](guides/copilot-studio-sandbox.md#test-a-policy-in-your-own-agent). Allow about 30 minutes after account setup. |
| Check a proposal with a Copilot Studio custom connector | Follow the [sandbox REST lab](guides/copilot-studio-rest-policy-lab.md). Plan 30 minutes to match the first decision to its session once the connector and sample session are ready. Schedule review setup separately. |
| Verify a protected write from Copilot Studio | [Request the signed package and prepare a managed-solution test](guides/copilot-studio-sandbox.md#check-a-protected-write). Plan setup with your administrator and developer. Reserve 30 minutes to verify the prepared cases. |
| Record a runtime decision or evaluate another integration | Start with the [LangGraph tutorial](https://docs.veriproof.app/training/developer/govern-a-real-agent) or the [Development Gateway checklist](guides/development-gateway.md). |
| Find training for my role | Open the [Learning Center](https://learn.veriproof.app/learn) or read about [VeriProof Certification](https://learn.veriproof.app/certification). |

## Quick start

Download or clone this repository once to get both the offline Copilot Studio workshop and the files for the REST lab. If you started with the Learning Center's starter ZIP, use the full repository for the REST lab. The connector definition, connection settings, and request helper are in `guides/`.

1. On GitHub, select **Code > Download ZIP** and extract the archive. If you use Git, run `git clone https://github.com/RJRLABS/VeriProof.git` instead.
2. Open a terminal in the extracted or cloned folder that contains `package.json`.
3. Run `node --version` and `npm --version`. Use Node.js 22 or later and confirm npm prints a version.
4. Run the command for the workshop you chose.

```sh
npm run workshop:agentforce
npm run workshop:copilot-studio
npm run workshop
```

Each run starts with fresh fictional records. `npm run workshop` records two simulated payments. Its signed snapshot is included in the checkout.

```sh
npm run verify:evidence
npm test
```

The first command checks the signed refund files. The second runs the tests for the workshops and the evidence verifier.

See [support](SUPPORT.md) for workshop issues and customer support, or [contribute a fix](CONTRIBUTING.md).

## License

The code in this repository is available under the [MIT License](LICENSE). The VeriProof SDKs that your own agent installs are separate, and the VeriProof SDK License Agreement covers them.
