import { createHash, randomUUID } from 'node:crypto';

const sessions = process.argv.slice(2);
if (![1, 2].includes(sessions.length) || sessions.some(id => !/^vps_[a-f0-9]{32}$/.test(id)) || sessions[0] === sessions[1]) {
  console.error('Enter the 40-unit Session ID from the Python quickstart. For review, add the separate 140-unit Session ID.');
  process.exit(1);
}

// The lab uses only simple strings, booleans, null, and small integers.
function digest(data) {
  const json = JSON.stringify(data, (_, value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]))
      : value);
  return createHash('sha256').update(json).digest('hex');
}

async function activeProfile() {
  const origin = 'https://ingest.veriproof.app';
  const parts = process.env.VERIPROOF_API_KEY?.split('.');
  if (parts?.length !== 3 || !parts[1] || !parts[2] || (process.env.VERIPROOF_ENDPOINT || origin).replace(/\/$/, '') !== origin) {
    throw new Error('Use the hosted Development key and endpoint from the Python quickstart.');
  }
  const response = await fetch(origin + '/v1/human-interaction-profiles/active/fictional-payment-review', {
    headers: { 'x-functions-key': parts[1], 'X-API-Key': parts[2] },
    redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Profile lookup returned ${response.status}. Check the application key and active profile.`);
  const profile = await response.json();
  if (profile.profileKey !== 'fictional-payment-review' || profile.state !== 'active' ||
      !Number.isSafeInteger(profile.version) || profile.version < 1 || !/^[a-f0-9]{64}$/.test(profile.digest) ||
      profile.fields?.length !== 0 || profile.editablePaths?.length !== 0 || profile.reviewerGuidance != null ||
      profile.resumeMode !== 'continue_original' || JSON.stringify(profile.permittedOutcomes) !== '["approved","rejected"]') {
    throw new Error('Use the lab approval profile with its default settings and no extra fields or instructions.');
  }
  return profile;
}

function reviewContext(profile, input) {
  const context = {
    contextDigest: '', executionSummary: 'A sandbox agent requested a policy check.',
    proposedActionSummary: 'Review fictional payment QS-140 for 140 units.',
    facts: [{ key: 'payment_amount', label: 'Payment amount', value: { kind: 'integer', value: input.amount },
      source: 'application_provided', classification: 'internal' }],
    evidenceReferences: [], truncated: false, unavailableData: [],
  };
  context.contextDigest = digest(context);
  const request = {
    interactionRequestId: randomUUID(), profileKey: profile.profileKey, profileVersion: profile.version,
    profileDigest: profile.digest, requestDigest: '', fields: [], contextProjection: context,
    permittedOutcomes: profile.permittedOutcomes, resumeMode: profile.resumeMode,
    editableScopeDigest: digest([]), protectedPayloadDigest: digest(input), reviewerGuidance: null,
  };
  // The service hashes the typed request with null guidance and restores that
  // default when the optional field is absent from the connector payload.
  request.requestDigest = digest(request);
  delete request.reviewerGuidance;
  return { interactionRequest: request };
}

let profile;
if (sessions.length === 2) {
  try { profile = await activeProfile(); }
  catch (error) {
    console.error(error instanceof TypeError ? 'Could not read the active profile. Check the hosted endpoint.' : error.message);
    process.exit(1);
  }
}
const run = randomUUID();
for (const [index, amount] of [40, 140].slice(0, sessions.length).entries()) {
  const reference = `QS-${amount}`;
  const input = { reference, amount };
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
      input,
      facts: { payment_amount: amount },
      industry: {},
    },
    ...(amount === 140 ? { humanReviewContext: reviewContext(profile, input) } : {}),
  }, null, 2));
  if (index === 0 && profile) console.log();
}
