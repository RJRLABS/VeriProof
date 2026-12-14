import { randomUUID } from 'node:crypto';

const sessions = process.argv.slice(2);
if (sessions.length !== 2 || sessions.some(id => !/^vps_[a-f0-9]{32}$/.test(id)) || sessions[0] === sessions[1]) {
  console.error('Use two different Session IDs from the Python quickstart. Put the 40-unit session first, then the 140-unit session.');
  process.exit(1);
}

const run = randomUUID();
for (const [index, amount] of [40, 140].entries()) {
  const reference = `QS-${amount}`;
  const id = `copilot-lab-${run}-${amount === 40 ? 'allow' : 'escalate'}`;
  console.log(JSON.stringify({
    contractVersion: '2.0',
    snapshotProfile: 'sdk-governed-action-v1',
    interventionPoint: 'input',
    sessionId: sessions[index],
    decisionCorrelationId: id,
    invocationId: id,
    snapshot: {
      reference, amount, actionName: 'payment.create',
      input: { reference, amount },
      facts: { payment_amount: amount },
      industry: {},
    },
  }, null, 2));
  if (index === 0) console.log();
}
