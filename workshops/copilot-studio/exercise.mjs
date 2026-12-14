import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

function checkRules(record) {
  if (!['approve', 'deny'].includes(record.proposedDecision)) {
    return { result: 'Deny', reason: 'Unrecognized decision. Choose approve or deny.' };
  }
  if (typeof record.physicianReviewed !== 'boolean' || typeof record.specialtyMatches !== 'boolean') {
    return { result: 'Deny', reason: 'The rule needs an explicit yes or no for both review facts.' };
  }
  if (record.proposedDecision === 'deny' && !record.physicianReviewed) {
    return { result: 'Deny', reason: 'The proposed denial needs physician review.' };
  }
  if (!record.specialtyMatches) {
    return { result: 'Escalate', reason: 'A specialist must review this proposal.' };
  }
  return { result: 'Allow', reason: 'The proposal passed both workshop rules.' };
}

export function createExercise(fixtures) {
  const records = new Map();
  for (const record of fixtures) {
    if (typeof record?.id !== 'string' || !/^[a-z0-9-]+$/.test(record.id) || records.has(record.id)) {
      throw new Error('Each workshop record needs a unique ID using lowercase letters, numbers, or hyphens.');
    }
    if (!Number.isSafeInteger(record.version) || record.version < 1 || record.version === Number.MAX_SAFE_INTEGER) {
      throw new Error(`Set a valid positive record version for ${record.id}.`);
    }
    records.set(record.id, { ...record, status: 'awaiting determination' });
  }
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
      if (!Number.isSafeInteger(confirmedVersion) || confirmedVersion < 1) {
        throw new Error('Open the current record and confirm its details before submitting.');
      }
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
      if (session.ruleCheck.result === 'Escalate') session.review = { decision: 'pending' };
      if (session.ruleCheck.result === 'Allow') execute(record, session);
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
  const cases = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));
  const workshop = createExercise(cases);
  const requests = workshop.showRequests();
  const selected = selectedId ? requests.filter(({ id }) => id === selectedId) : requests;
  if (selected.length === 0) throw new Error(`Choose a request ID from cases.json: ${requests.map(({ id }) => id).join(', ')}.`);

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
