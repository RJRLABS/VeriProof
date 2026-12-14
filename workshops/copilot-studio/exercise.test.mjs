import assert from 'node:assert/strict';
import test from 'node:test';
import { createExercise } from './exercise.mjs';

test('undecided requests are not reviews, and a stopped proposal cannot write', () => {
  const workshop = createExercise();
  assert.equal(workshop.showRequests().length, 3);
  assert.deepEqual(workshop.showReviewQueue(), []);
  assert.equal(workshop.submit('workshop-01', 1).ruleCheck.result, 'stopped');
  assert.throws(() => workshop.resume('workshop-01', 1), /approved review/);
  assert.equal(workshop.showRequests()[0].status, 'awaiting determination');
  assert.deepEqual(workshop.showReviewQueue(), []);
  assert.deepEqual(workshop.showReceipts(), []);
});

test('review approval and application execution are separate and resume writes once', () => {
  const workshop = createExercise();
  const submission = workshop.submit('workshop-02', 1);
  assert.equal(submission.ruleCheck.result, 'review required');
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
  const workshop = createExercise();
  workshop.submit('workshop-02', 1);
  workshop.recordReviewerDecision('workshop-02', 1, 'rejected');
  assert.throws(() => workshop.resume('workshop-02', 1), /approved review/);
  assert.equal(workshop.showRequests()[1].status, 'awaiting determination');
  assert.deepEqual(workshop.showReceipts(), []);
});

test('an allowed proposal needs the current version, and a repeat returns the same receipt', () => {
  const workshop = createExercise();
  assert.throws(() => workshop.submit('workshop-03', 0), /current record/);
  const submission = workshop.submit('workshop-03', 1);
  assert.equal(submission.ruleCheck.result, 'allowed');
  assert.equal(submission.receipt.recordVersion, 2);
  assert.deepEqual(workshop.submit('workshop-03', 1), submission);
  assert.deepEqual(workshop.showReceipts(), [submission.receipt]);
  assert.equal(workshop.showRequests()[2].status, 'approved');
});
