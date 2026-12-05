# VeriProof customer workshop

Run a support agent’s refund workflow locally. See which requests pay automatically, which need a manager’s decision, and how the payment record reflects that decision.

| Start here | What you’ll do |
| --- | --- |
| [Try the browser demo](https://veriproof.app/simulators/refund-support/) | Follow a refund through the agent and manager views. |
| [Run the refund workshop](workshops/refund-approval/README.md) | Change the policy, replay a request, and inspect the sample ledger. |
| [Evaluate a Development Gateway](guides/development-gateway.md) | Use the checklist to test your Development Gateway and synthetic refund tool. |
| [Check signed sample evidence](evidence/README.md) | Verify the sample timeline and ledger against the workshop signing key. |

## Quick start

From the checkout root, with Node.js 22 or later and npm:

```sh
npm ci --offline --no-audit
npm run workshop
npm run verify:evidence
```

The local workshop uses fictional orders, scripted decisions, and a fresh in-memory ledger on every run. The default scenario records two payments. The evidence command checks a signed snapshot of that default scenario.

See [support](SUPPORT.md) for workshop issues and customer support.
