import assert from 'node:assert/strict';
import { Veriproof } from '@veriproof/sdk-core';
import { VeriproofTestHarness } from '@veriproof/sdk-core/testing';

async function cancel(vp: Veriproof) {
  const order = { order_id: 'A17', refund_amount: 120 };
  let calls = 0;
  try {
    const result = await vp.govern(
      'order.cancel', order,
      ({ input }) => {
        calls++;
        return { cancelled: input.order_id, refund: input.refund_amount };
      },
      { facts: { refund_amount: order.refund_amount } },
    );
    console.log('Session:', result.sessionId);
    console.log(result.status, '| calls:', calls, '| execution:', result.execution ?? '-', '| receipt:', 'value' in result ? result.value : '-');
    return [result.status, calls];
  } finally {
    await vp.shutdown();
  }
}

if (process.argv[2] === '--live') {
  await cancel(Veriproof.fromEnv());
} else {
  for (const [decision, expected, calls] of [
    ['allow', 'completed', 1],
    ['cap', 'transformed', 1],
    ['deny', 'blocked', 0],
    ['escalate', 'review_required', 0],
    ['withhold', 'blocked', 1],
  ] as const) {
    const local = new VeriproofTestHarness();
    if (decision === 'escalate') local.reviewRequired();
    else if (decision === 'cap') {
      const input = { order_id: 'A17', refund_amount: 90 };
      local.respondWith({ verdict: 'transform', replacement: { input } });
    } else if (decision === 'withhold') local.respondWith({ verdict: 'allow' }, { verdict: 'deny' });
    else local.respondWith({ verdict: decision });
    assert.deepEqual(await cancel(local.veriproof), [expected, calls]);
  }
}
