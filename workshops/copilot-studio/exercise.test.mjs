import assert from 'node:assert/strict';
import test from 'node:test';
import { createExercise } from './exercise.mjs';
import { replayReview } from './protocol.mjs';

const baseline = [
  { id: 'workshop-01', version: 1, proposedDecision: 'deny', physicianReviewed: false, specialtyMatches: true },
  { id: 'workshop-02', version: 1, proposedDecision: 'approve', physicianReviewed: true, specialtyMatches: false },
  { id: 'workshop-03', version: 1, proposedDecision: 'approve', physicianReviewed: true, specialtyMatches: true },
];

test('undecided requests are not reviews, and a stopped proposal cannot write', () => {
  const workshop = createExercise(baseline);
  assert.equal(workshop.showRequests().length, 3);
  assert.deepEqual(workshop.showReviewQueue(), []);
  assert.equal(workshop.submit('workshop-01', 1).ruleCheck.result, 'Deny');
  assert.throws(() => workshop.resume('workshop-01', 1), /approved review/);
  assert.equal(workshop.showRequests()[0].status, 'awaiting determination');
  assert.deepEqual(workshop.showReviewQueue(), []);
  assert.deepEqual(workshop.showReceipts(), []);
});

test('review approval and application execution are separate and resume writes once', () => {
  const workshop = createExercise(baseline);
  const submission = workshop.submit('workshop-02', 1);
  assert.equal(submission.ruleCheck.result, 'Escalate');
  assert.deepEqual(workshop.showReviewQueue(), [submission]);
  assert.throws(() => workshop.resume('workshop-02', 1), /approved review/);
  assert.equal(workshop.recordReviewerDecision('workshop-02', 1, 'approved').receipt, null);
  assert.deepEqual(workshop.showReviewQueue(), []);
  assert.equal(workshop.showRequests()[1].status, 'awaiting determination');
  const execution = workshop.resume('workshop-02', 1);
  assert.equal(execution.receipt.status, 'approved');
  assert.deepEqual(workshop.resume('workshop-02', 1), execution);
  assert.deepEqual(workshop.showReceipts(), [execution.receipt]);
});

test('a rejected review leaves the record awaiting determination', () => {
  const workshop = createExercise(baseline);
  workshop.submit('workshop-02', 1);
  workshop.recordReviewerDecision('workshop-02', 1, 'rejected');
  assert.throws(() => workshop.resume('workshop-02', 1), /approved review/);
  assert.equal(workshop.showRequests()[1].status, 'awaiting determination');
  assert.deepEqual(workshop.showReceipts(), []);
});

test('an allowed proposal needs the current version, and a repeat returns the same receipt', () => {
  const workshop = createExercise(baseline);
  assert.throws(() => workshop.submit('workshop-03', 0), /current record/);
  const submission = workshop.submit('workshop-03', 1);
  assert.equal(submission.ruleCheck.result, 'Allow');
  assert.throws(() => workshop.submit('workshop-03', '1'), /current record/);
  assert.equal(submission.receipt.recordVersion, 2);
  assert.deepEqual(workshop.submit('workshop-03', 1), submission);
  assert.deepEqual(workshop.showReceipts(), [submission.receipt]);
  assert.equal(workshop.showRequests()[2].status, 'approved');
});

test('an unknown proposal, a missing fact, and a string-valued fact each deny without writing', () => {
  for (const invalid of [
    { proposedDecision: 'pend' },
    { specialtyMatches: undefined },
    { physicianReviewed: 'false' },
  ]) {
    const workshop = createExercise([{ ...baseline[2], ...invalid }]);
    const { ruleCheck } = workshop.submit('workshop-03', 1);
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
