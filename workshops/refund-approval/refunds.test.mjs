import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openRefundLedger } from './refunds.mjs';
import { denialRequest, revisionRequest, routineRequest, runScenarios } from './scenarios.mjs';

const policy = { currency: 'USD', automaticLimitMinor: 50000 };

test('routine refund is paid and the exact limit is inclusive', () => {
  const ledger = openRefundLedger(policy);
  assert.equal(ledger.submit({ ...routineRequest, amountMinor: 50000 }).status, 'paid');
});

test('escalation pauses payment and denial leaves the ledger empty', () => {
  const ledger = openRefundLedger(policy);
  assert.deepEqual(ledger.submit(denialRequest), { status: 'pending_review' });
  assert.deepEqual(ledger.snapshot().payments, []);
  assert.deepEqual(ledger.review(denialRequest.operationId, { type: 'deny' }), { status: 'denied' });
  assert.deepEqual(ledger.submit(denialRequest), { status: 'denied' });
  assert.deepEqual(ledger.snapshot().payments, []);
});

test('approved edit and identical retry yield one receipt at the reviewed amount', () => {
  const ledger = openRefundLedger(policy);
  ledger.submit(revisionRequest);
  assert.throws(() => ledger.review(revisionRequest.operationId, { type: 'approve', amountMinor: 90001 }));
  assert.deepEqual(ledger.snapshot().payments, []);
  const approved = ledger.review(revisionRequest.operationId, { type: 'approve', amountMinor: 60000 });
  assert.equal(approved.receipt.amountMinor, 60000);
  assert.deepEqual(ledger.submit(revisionRequest), approved);
  assert.throws(() => ledger.submit({ ...revisionRequest, amountMinor: 60000 }), /different refund request/);
  assert.deepEqual(ledger.snapshot().payments, [approved.receipt]);
});

test('changing the limit changes which requests are escalated', () => {
  const { events, payments } = runScenarios({ ...policy, automaticLimitMinor: 100000 });
  assert.equal(events.filter((event) => event.outcome === 'Escalate').length, 0);
  assert.equal(payments.length, 3);
});
