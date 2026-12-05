export function openRefundLedger(policy) {
  const { currency, automaticLimitMinor } = policy;
  if (currency !== 'USD' || !Number.isSafeInteger(automaticLimitMinor) || automaticLimitMinor < 0) {
    throw new Error('Set automaticLimitMinor to a nonnegative integer in USD cents.');
  }

  const operations = new Map();
  const payments = [];
  const events = [];

  function record(operationId, type, details = {}) {
    events.push({ operationId, type, ...details });
  }

  function pay(operation, amountMinor) {
    const { operationId, orderId } = operation.request;
    const receipt = { operationId, orderId, currency, amountMinor, reference: `SIM-${operationId}` };
    payments.push(receipt);
    operation.result = { status: 'paid', receipt };
    record(operationId, 'payment_recorded', { amountMinor, reference: receipt.reference });
  }

  function submit({ operationId, orderId, amountMinor }) {
    if (!operationId || !orderId || !Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
      throw new Error('Provide an operation ID, an order ID, and a positive amount in cents.');
    }

    const previous = operations.get(operationId);
    if (previous) {
      if (previous.request.orderId !== orderId || previous.request.amountMinor !== amountMinor) {
        throw new Error('This operation ID already belongs to a different refund request.');
      }
      record(operationId, 'request_replayed', { status: previous.result.status });
      return structuredClone(previous.result);
    }

    const operation = { request: { operationId, orderId, amountMinor } };
    operations.set(operationId, operation);
    const outcome = amountMinor > automaticLimitMinor ? 'Escalate' : 'Allow';
    record(operationId, 'policy_decided', { outcome, requestedAmountMinor: amountMinor });
    if (outcome === 'Allow') {
      pay(operation, amountMinor);
    } else {
      operation.result = { status: 'pending_review' };
    }
    return structuredClone(operation.result);
  }

  function review(operationId, decision) {
    const operation = operations.get(operationId);
    if (operation?.result.status !== 'pending_review') {
      throw new Error('Review requires a pending refund.');
    }
    if (decision.type === 'deny') {
      record(operationId, 'review_decided', { decision: 'deny', reviewer: 'demo-manager' });
      operation.result = { status: 'denied' };
    } else if (decision.type === 'approve') {
      const { amountMinor } = decision;
      if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0 || amountMinor > operation.request.amountMinor) {
        throw new Error('Approve a positive amount at or below the requested amount.');
      }
      record(operationId, 'review_decided', { decision: 'approve', reviewer: 'demo-manager', amountMinor });
      pay(operation, amountMinor);
    } else {
      throw new Error('Choose approve or deny.');
    }
    return structuredClone(operation.result);
  }

  return {
    submit,
    review,
    snapshot: () => structuredClone({ events, payments }),
  };
}
