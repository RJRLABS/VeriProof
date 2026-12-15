import assert from 'node:assert/strict';
import test from 'node:test';
import { createExercise } from './exercise.mjs';
import { replayReview } from './protocol.mjs';

const sam = { id: 'PA-1042', version: 3, proposedDecision: 'deny', physicianReviewed: false, specialtyMatches: true };
const casey = { id: 'PA-2086', version: 2, proposedDecision: 'approve', physicianReviewed: true, specialtyMatches: false };
const riley = { id: 'PA-3091', version: 4, proposedDecision: 'approve', physicianReviewed: true, specialtyMatches: true };
const baseline = [sam, casey, riley];

test('undecided requests are not reviews, and a stopped proposal cannot write', () => {
  const workshop = createExercise(baseline);
  assert.equal(workshop.showRequests().length, 3);
  assert.deepEqual(workshop.showReviewQueue(), []);
  assert.equal(workshop.submit(sam.id, sam.version).ruleCheck.result, 'Deny');
  assert.throws(() => workshop.resume(sam.id, sam.version), /approved review/);
  assert.equal(workshop.showRequests()[0].status, 'awaiting determination');
  assert.deepEqual(workshop.showReviewQueue(), []);
  assert.deepEqual(workshop.showReceipts(), []);
});

test('review approval and application execution are separate and resume writes once', () => {
  const workshop = createExercise(baseline);
  const submission = workshop.submit(casey.id, casey.version);
  assert.equal(submission.ruleCheck.result, 'Escalate');
  assert.deepEqual(workshop.showReviewQueue(), [submission]);
  assert.throws(() => workshop.resume(casey.id, casey.version), /approved review/);
  assert.equal(workshop.recordReviewerDecision(casey.id, casey.version, 'approved').receipt, null);
  assert.deepEqual(workshop.showReviewQueue(), []);
  assert.equal(workshop.showRequests()[1].status, 'awaiting determination');
  const execution = workshop.resume(casey.id, casey.version);
  assert.equal(execution.receipt.recordVersion, 3);
  assert.equal(execution.receipt.status, 'approved');
  assert.deepEqual(workshop.resume(casey.id, casey.version), execution);
  assert.deepEqual(workshop.showReceipts(), [execution.receipt]);
});

test('a rejected review leaves the record awaiting determination', () => {
  const workshop = createExercise(baseline);
  workshop.submit(casey.id, casey.version);
  workshop.recordReviewerDecision(casey.id, casey.version, 'rejected');
  assert.throws(() => workshop.resume(casey.id, casey.version), /approved review/);
  assert.equal(workshop.showRequests()[1].status, 'awaiting determination');
  assert.deepEqual(workshop.showReceipts(), []);
});

test('an allowed proposal needs the current version, and a repeat returns the same receipt', () => {
  const workshop = createExercise(baseline);
  assert.throws(() => workshop.submit(riley.id, riley.version - 1), /current record/);
  assert.throws(() => workshop.submit(riley.id, 0), /current record/);
  const submission = workshop.submit(riley.id, riley.version);
  assert.equal(submission.ruleCheck.result, 'Allow');
  assert.throws(() => workshop.submit(riley.id, String(riley.version)), /current record/);
  assert.equal(submission.receipt.recordVersion, 5);
  assert.deepEqual(workshop.submit(riley.id, riley.version), submission);
  assert.deepEqual(workshop.showReceipts(), [submission.receipt]);
  assert.equal(workshop.showRequests()[2].status, 'approved');
});

test('an unknown proposal, a missing fact, and a string-valued fact each deny without writing', () => {
  for (const invalid of [
    { proposedDecision: 'pend' },
    { specialtyMatches: undefined },
    { physicianReviewed: 'false' },
  ]) {
    const workshop = createExercise([{ ...riley, ...invalid }]);
    const { ruleCheck } = workshop.submit(riley.id, riley.version);
    assert.equal(ruleCheck.result, 'Deny');
    if (invalid.proposedDecision) assert.match(ruleCheck.reason, /Unrecognized decision/);
    assert.deepEqual(workshop.showReviewQueue(), []);
    assert.deepEqual(workshop.showReceipts(), []);
  }
});

test('the local Gateway replay dispatches only after approval and returns the MCP result', async () => {
  const observed = await replayReview(() => {});
  assert.equal(observed.state, 'resumed');
  assert.equal(observed.toolCalls, 1);
  assert.equal(observed.result.id, 1);
  assert.match(observed.result.result.content[0].text, /Receipt demo-release-1/);

  assert.deepEqual(await replayReview(() => {}, false), { state: 'not_authorized', toolCalls: 0 });
});
