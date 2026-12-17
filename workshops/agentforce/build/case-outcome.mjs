import { createHash } from 'node:crypto';

export const caseOutcomeDigestAttribute = 'salesforce.case.recorded_outcome_sha256';

export function caseOutcomeDigest(sessionId, caseId, priority) {
  const outcome = JSON.stringify(['salesforce.case.update_priority.v1', sessionId, caseId, priority]);
  return createHash('sha256').update(outcome).digest('hex');
}
