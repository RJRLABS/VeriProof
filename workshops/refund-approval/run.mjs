import { readFileSync } from 'node:fs';
import { runScenarios } from './scenarios.mjs';

const policy = JSON.parse(readFileSync(new URL('./policy.json', import.meta.url), 'utf8'));
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: policy.currency });
const money = (cents) => dollars.format(cents / 100);
const { events, payments } = runScenarios(policy);

console.log(`Refund workshop | Automatic approval through ${money(policy.automaticLimitMinor)}`);
for (const event of events) {
  const label = `  ${event.operationId}`;
  switch (event.type) {
    case 'policy_decided':
      console.log(`${label}  ${event.outcome} for ${money(event.requestedAmountMinor)}`);
      break;
    case 'review_decided':
      console.log(event.decision === 'approve'
        ? `${label}  Manager approved ${money(event.amountMinor)}`
        : `${label}  Manager denied the refund`);
      break;
    case 'payment_recorded':
      console.log(`${label}  Recorded ${money(event.amountMinor)} in the sample ledger (${event.reference})`);
      break;
    case 'request_replayed':
      console.log(`${label}  Reused existing result (${event.status})`);
      break;
  }
}

console.log(`\nSample ledger: ${payments.length} payments. Every run starts with an empty ledger.`);
