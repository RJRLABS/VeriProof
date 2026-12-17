import { createHash } from 'node:crypto';
import { jwtVerify } from 'jose';

export const caseExecutionHeader = 'x-veriproof-case-execution';
export const caseExecutionAudience = 'urn:veriproof:salesforce:case-policy:v1';
export const caseExecutionUserAttribute = 'salesforce.case.execution_user_sha256';
export const caseOutcomeReporterAttribute = 'salesforce.case.outcome_reporter_sha256';

const clockToleranceSeconds = 5;
const maximumLifetimeSeconds = 60;
const digestPattern = /^[0-9a-f]{64}$/u;

export function createCaseExecutionVerifier({ organizationId, publicKey, validFrom, validTo }) {
  if (typeof organizationId !== 'string' || !/^00D[A-Za-z0-9]{15}$/u.test(organizationId)
      || publicKey?.asymmetricKeyType !== 'rsa' || publicKey.asymmetricKeyDetails.modulusLength < 2048
      || !Number.isFinite(validFrom) || !Number.isFinite(validTo) || validFrom >= validTo)
    throw new Error('Set the trusted Salesforce organization and its RSA signing certificate.');

  return async function verifyExecution(values, path, body) {
    const now = Date.now();
    const token = values?.length === 1 ? values[0] : undefined;
    if (!token || token.length > 2_048 || now < validFrom || now >= validTo) return undefined;

    try {
      const { payload } = await jwtVerify(token, publicKey, {
        algorithms: ['RS256'], issuer: organizationId, audience: caseExecutionAudience,
        requiredClaims: ['sub', 'exp'], clockTolerance: clockToleranceSeconds,
      });
      const { sub, aud, exp, issued_at: issuedAt, action_path: actionPath, request_sha256: requestDigest } = payload;
      if (aud !== caseExecutionAudience || typeof sub !== 'string' || sub.length !== 64 || !digestPattern.test(sub)
          || !Number.isSafeInteger(issuedAt) || !Number.isSafeInteger(exp) || exp <= issuedAt
          || issuedAt > Math.floor(now / 1000) + clockToleranceSeconds || exp - issuedAt > maximumLifetimeSeconds
          || actionPath !== path || requestDigest !== createHash('sha256').update(body).digest('hex')) return undefined;
      return sub;
    } catch {
      return undefined;
    }
  };
}
