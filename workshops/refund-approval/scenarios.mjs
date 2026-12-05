import { openRefundLedger } from './refunds.mjs';

export const routineRequest = { operationId: 'refund-101', orderId: 'order-101', amountMinor: 2500 };
export const revisionRequest = { operationId: 'refund-102', orderId: 'order-102', amountMinor: 90000 };
export const denialRequest = { operationId: 'refund-103', orderId: 'order-103', amountMinor: 75000 };

export function runScenarios(policy) {
  const ledger = openRefundLedger(policy);
  ledger.submit(routineRequest);

  if (ledger.submit(revisionRequest).status === 'pending_review') {
    ledger.review(revisionRequest.operationId, { type: 'approve', amountMinor: 60000 });
  }

  if (ledger.submit(denialRequest).status === 'pending_review') {
    ledger.review(denialRequest.operationId, { type: 'deny' });
  }

  ledger.submit(revisionRequest);
  return ledger.snapshot();
}
