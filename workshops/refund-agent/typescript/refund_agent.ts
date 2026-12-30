import { Veriproof } from '@veriproof/sdk-core';

const vp = Veriproof.fromEnv();
try {
  const order = { order_id: 'TEST-40', amount: 40 };
  const result = await vp.govern(
    'refund.issue', order,
    (call) => {
      call.throwIfStopped();
      // Only this callback simulates the payment. No money moves.
      return { refund_id: 'SIM-' + call.input.order_id };
    },
    { facts: { refund_amount: order.amount } }, // US dollars
  );
  console.log('Status:', result.status);
  console.log('Session ID:', result.sessionId);
} finally {
  await vp.shutdown();
}
