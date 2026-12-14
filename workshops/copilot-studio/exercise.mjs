import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const cases = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));

function checkRules(record) {
  if (record.proposedDecision === 'deny' && !record.physicianReviewed) {
    return { result: 'stopped', reason: 'The proposed denial needs physician review.' };
  }
  if (!record.specialtyMatches) {
    return { result: 'review required', reason: 'A specialist must review this proposal.' };
  }
  return { result: 'allowed', reason: 'The proposal passed both workshop rules.' };
}

export function createExercise(fixtures = cases) {
  const records = new Map(fixtures.map((record) => [record.id, { ...record, status: 'awaiting determination' }]));
  const sessions = new Map();
  const receipts = [];

  function execute(record, session) {
    record.status = record.proposedDecision === 'approve' ? 'approved' : 'denied';
    record.version += 1;
    session.receipt = {
      id: `workshop-receipt-${receipts.length + 1}`,
      recordId: record.id,
      recordVersion: record.version,
      status: record.status,
    };
    receipts.push(session.receipt);
  }

  return {
    showRequests: () => structuredClone([...records.values()]),
    showReviewQueue: () => structuredClone([...sessions.values()]
      .filter((session) => session.review?.decision === 'pending')),
    showReceipts: () => structuredClone(receipts),

    submit(id, confirmedVersion) {
      const record = records.get(id);
      if (!record) throw new Error('Choose an exact workshop request ID.');
      const key = `${id}:${confirmedVersion}`;
      if (sessions.has(key)) return structuredClone(sessions.get(key));
      if (record.version !== confirmedVersion || record.status !== 'awaiting determination') {
        throw new Error('Open the current record and confirm its details before submitting.');
      }

      const session = {
        recordId: id,
        confirmedVersion,
        proposedDecision: record.proposedDecision,
        ruleCheck: checkRules(record),
        review: null,
        receipt: null,
      };
      if (session.ruleCheck.result === 'review required') session.review = { decision: 'pending' };
      if (session.ruleCheck.result === 'allowed') execute(record, session);
      sessions.set(key, session);
      return structuredClone(session);
    },

    // This method represents a separate, authorized reviewer in the simulation.
    recordReviewerDecision(id, confirmedVersion, decision) {
      const session = sessions.get(`${id}:${confirmedVersion}`);
      if (session?.review?.decision !== 'pending') throw new Error('This request has no pending review.');
      if (!['approved', 'rejected'].includes(decision)) throw new Error('Choose approved or rejected.');
      session.review.decision = decision;
      return structuredClone(session);
    },

    // This method represents the application receiving the review decision and resuming.
    resume(id, confirmedVersion) {
      const session = sessions.get(`${id}:${confirmedVersion}`);
      if (session?.review?.decision !== 'approved') throw new Error('An approved review is required to resume.');
      if (session.receipt) return structuredClone(session);
      const record = records.get(id);
      if (record.version !== confirmedVersion || record.status !== 'awaiting determination') {
        throw new Error('The record changed before the application resumed.');
      }
      execute(record, session);
      return structuredClone(session);
    },
  };
}

function run(selectedId) {
  const workshop = createExercise();
  const requests = workshop.showRequests();
  const selected = selectedId ? requests.filter(({ id }) => id === selectedId) : requests;
  if (selected.length === 0) throw new Error('Choose workshop-01, workshop-02, or workshop-03.');

  console.log('Requests awaiting determination:', requests.filter(({ status }) => status === 'awaiting determination').length);
  console.log('Reviews waiting for a person:', workshop.showReviewQueue().length);
  for (const { id, version } of selected) {
    console.log(`\n${id} after confirmation:`, workshop.submit(id, version));
  }

  for (const { recordId, confirmedVersion } of workshop.showReviewQueue()) {
    const reviewed = workshop.recordReviewerDecision(recordId, confirmedVersion, 'approved');
    console.log('\nReviewer approved. Application receipt:', reviewed.receipt ?? 'none yet');
    console.log('Application resumed. Receipt:', workshop.resume(recordId, confirmedVersion).receipt);
  }

  const { id, version } = selected.at(-1);
  console.log(`\nRepeating the same ${id} submission. Receipt:`, workshop.submit(id, version).receipt ?? 'none');
  console.log('Total application writes:', workshop.showReceipts().length);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    run(process.argv[2]);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
