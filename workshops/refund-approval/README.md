# Run the refund workshop

Use Node.js 22 or later and npm. From the checkout root:

```sh
npm ci --offline --no-audit
npm run workshop
```

The workshop runs locally using scripted customer requests and manager decisions. It sends no payment requests outside the process. All amounts use integer USD cents in the source files.

## Read the result

| Operation | Request | Default result |
| --- | ---: | --- |
| `refund-101` | $25 | Policy allows the refund. The ledger records $25. |
| `refund-102` | $900 | Policy escalates. The manager approves $600 and the ledger records $600. |
| `refund-103` | $750 | Policy escalates. The manager denies it and the ledger has no payment for this operation. |
| Replay of `refund-102` | $900 | The request uses the original operation ID and amount. It gets the stored $600 result, and the ledger stays at two payments. |

## Change the policy

1. In [policy.json](policy.json), change `automaticLimitMinor` from `50000` to `100000`.
2. Run `npm run workshop` again. Now all three requests fall within the $1,000 limit. The $900 request pays at the original amount, and replay still leaves one payment for that operation.
3. Restore the value to `50000` and run the workshop to return to the default cases. Each run begins with an empty ledger.

Run `npm test` to check the policy boundary, review, denial, replay, and evidence verification. The [signed sample](../../evidence/README.md) captures the default run. For the connected workflow, follow the [Development Gateway guide](../../guides/development-gateway.md).
