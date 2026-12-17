import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { SignJWT } from 'jose';
import { caseExecutionAudience, caseExecutionHeader, caseExecutionUserAttribute, caseOutcomeReporterAttribute,
  createCaseExecutionVerifier } from './case-execution-proof.mjs';
import { createAdapter } from './adapter.mjs';


const caseId = '500000000000AbcAAE';
const invocationId = 'b'.repeat(32);
const ingestKey = 'vp_cust_' + randomBytes(32).toString('hex');
const ingressToken = `vp_sf_case_${randomBytes(32).toString('base64url')}`;
const startPath = '/v1/sdk/governed-actions/start';
const completePath = '/v1/sdk/governed-actions/complete';
const actionName = 'salesforce.case.update_priority';
const transactionId = `${invocationId}:start`;
const organizationId = '00D000000000001AAA';
const executionSubject = 'a'.repeat(64);

function startRequest() {
  return {
    schemaVersion: 1,
    protocolVersion: '1.0',
    transactionId,
    invocationId,
    control: { processId: invocationId, cursor: 0 },
    evidence: {
      traceId: invocationId,
      sessionId: invocationId,
      rootSpanId: 'c'.repeat(16),
      actionSpanId: 'd'.repeat(16),
      actionName,
      startedAtUnixNs: '1796650000000000000',
      sessionAttributes: {
        'veriproof.session.display_name': 'Salesforce Case priority',
        'veriproof.session.subject_reference': caseId,
      },
    },
    evaluation: {
      contractVersion: '2.0',
      interventionPoint: 'pre_tool_call',
      sessionId: invocationId,
      decisionCorrelationId: transactionId,
      invocationId,
      branchId: 'main',
      snapshot: {
        actionName,
        input: { caseId, priority: 'Low' },
        facts: { currentPriority: 'Medium', caseVersionUtcMillis: 1796650000000 },
      },
    },
  };
}

function completeRequest() {
  const { control, ...body } = startRequest();
  body.transactionId = `${invocationId}:complete`;
  body.startTransactionId = transactionId;
  body.applicationOutcome = { statusHint: 'completed', execution: 'result_withheld' };
  body.evaluation.interventionPoint = 'output';
  body.evaluation.decisionCorrelationId = body.transactionId;
  body.evaluation.snapshot.output = { caseId, priority: 'Low', source: 'salesforce_case_update' };
  return body;
}

async function open(t, server) {
  await once(server.listen(0, '127.0.0.1'), 'listening');
  t.after(() => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())));
  return `http://127.0.0.1:${server.address().port}`;
}

test('only a signed Case operation can reach the configured policy service', async t => {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const now = Date.now();
  const verifyExecution = createCaseExecutionVerifier({ organizationId, publicKey,
    validFrom: now - 60_000, validTo: now + 60_000 });
  const ingestOrigin = await open(t, createServer(async (request, response) => {
    let body = ''
    for await (const chunk of request) body += chunk
    forwarded.push({ headers: request.headers, attributes: JSON.parse(body).evidence.sessionAttributes })
    response.writeHead(200, { 'content-type': 'application/json' }).end('{}')
  }))
  const forwarded = []
  const adapter = await open(t, createAdapter({ ingestOrigin, ingestKey, ingressToken, verifyExecution }))
  async function post(path, envelope, mode) {
    const body = JSON.stringify(envelope)
    const proof = await new SignJWT({
      action_path: path, issued_at: Math.floor(now / 1000),
      request_sha256: createHash('sha256').update(body).digest('hex')
    }).setProtectedHeader({ alg: 'RS256' }).setIssuer(organizationId).setAudience(caseExecutionAudience)
      .setSubject(executionSubject).setExpirationTime(Math.floor(now / 1000) + 50).sign(privateKey)
    const result = await fetch(adapter + path, {
      method: 'POST', body: mode === 'changed' ? body + ' ' : body,
      headers: { 'content-type': 'application/json', [caseExecutionHeader]: proof,
        'x-veriproof-case-token': mode === 'invalid' ? 'invalid' : ingressToken },
    })
    await result.text()
    return result.status
  }
  assert.equal(await post('/other', {}), 404)
  assert.equal(await post(startPath, startRequest(), 'invalid'), 401)
  assert.equal(await post(startPath, startRequest(), 'changed'), 401)
  assert.equal(await post(startPath, { ...startRequest(), extra: true }), 400)
  assert.equal(forwarded.length, 0)
  assert.equal(await post(startPath, startRequest()), 200)
  assert.equal(await post(completePath, completeRequest()), 200)
  assert.equal(forwarded[0].attributes[caseExecutionUserAttribute], executionSubject)
  assert.equal(forwarded[1].attributes[caseOutcomeReporterAttribute], executionSubject)
  for (const { headers } of forwarded) {
    assert.equal(headers['x-api-key'], ingestKey)
    assert.equal(headers['x-veriproof-case-token'], undefined)
    assert.equal(headers[caseExecutionHeader], undefined)
  }
})
