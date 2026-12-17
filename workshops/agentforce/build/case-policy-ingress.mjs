import { timingSafeEqual } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { caseOutcomeDigest, caseOutcomeDigestAttribute } from './case-outcome.mjs';
const caseIdPattern = /^500[A-Za-z0-9]{12}(?:[A-Za-z0-5]{3})?$/u;
import { caseExecutionHeader, caseExecutionUserAttribute, caseOutcomeReporterAttribute } from './case-execution-proof.mjs';

const startPath = '/v1/sdk/governed-actions/start';
const completePath = '/v1/sdk/governed-actions/complete';
const maximumRequestBytes = 32_768;
const maximumResponseBytes = 262_144;
const json = /^application\/json(?:\s*;|\s*$)/iu;
const utf8 = new TextDecoder('utf-8', { fatal: true });
const action = 'salesforce.case.update_priority';
const priorities = new Set(['Low', 'Medium', 'High']);
const redactionCategories = new Set(['social_security_number', 'member_id', 'policy_number', 'bank_account_number']);
const redactedFieldsAttribute = 'salesforce.case.redacted_fields';
const reportStatuses = new Set(['completed', 'completed_with_warning', 'transformed']);
const reportFailures = new Set(['case_changed', 'case_already_set', 'case_write_refused']);
const caseWorkflowFacts = Object.freeze({
  businessContext: 'Change the priority of a Service Cloud test Case.',
  riskConcerns: 'Changing priority can affect which Cases the support team handles first.',
});

const envelopeFields = ['schemaVersion', 'protocolVersion', 'transactionId', 'invocationId', 'evidence'];
const evaluationFields = ['contractVersion', 'interventionPoint', 'sessionId', 'decisionCorrelationId',
  'invocationId', 'branchId', 'snapshot'];

function parseJson(text, maximum) {
  try {
    if (typeof text !== "string" || Buffer.byteLength(text, "utf8") > maximum) throw new SyntaxError("Invalid JSON");
    const value = JSON.parse(text);
    const stack = [];
    for (let index = 0; index < text.length; index++) {
      if (text[index] === '"') {
        const start = index++;
        while (text[index] !== '"') { if (text[index] === "\\") index++; index++; }
        let next = index + 1;
        while (/\s/.test(text[next] ?? "")) next++;
        if (text[next] === ":") {
          const names = stack.at(-1), name = JSON.parse(text.slice(start, index + 1));
          if (!(names instanceof Set) || names.has(name)) throw new SyntaxError("Invalid JSON");
          names.add(name);
        }
      } else if (text[index] === "{" || text[index] === "[") {
        stack.push(text[index] === "{" ? new Set() : null);
        if (stack.length > 16) throw new SyntaxError("Invalid JSON");
      } else if (text[index] === "}" || text[index] === "]") stack.pop();
    }
    return value;
  } catch { throw new SyntaxError("Invalid JSON"); }
}

function hasFields(value, fields) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === fields.length && fields.every(field => Object.hasOwn(value, field));
}

function matches(value, pattern) {
  return typeof value === 'string' && pattern.exec(value)?.[0] === value;
}

function allowsEvidence(evidence, invocationId) {
  return hasFields(evidence, ['traceId', 'sessionId', 'rootSpanId', 'actionSpanId', 'actionName',
    'startedAtUnixNs', 'sessionAttributes'])
    && evidence.traceId === invocationId && evidence.sessionId === invocationId && evidence.actionName === action
    && matches(evidence.rootSpanId, /^[a-f0-9]{16}$/u) && matches(evidence.actionSpanId, /^[a-f0-9]{16}$/u)
    && matches(evidence.startedAtUnixNs, /^[1-9][0-9]{12}000000$/u)
    && hasFields(evidence.sessionAttributes, ['veriproof.session.display_name', 'veriproof.session.subject_reference'])
    && evidence.sessionAttributes['veriproof.session.display_name'] === 'Salesforce Case priority'
    && matches(evidence.sessionAttributes['veriproof.session.subject_reference'], caseIdPattern);
}

function allowsCaseFacts(facts) {
  const fields = ['currentPriority', 'caseVersionUtcMillis'];
  if (!hasFields(facts, fields)) {
    if (!hasFields(facts, [...fields, 'redactedFields'])) return false;
    const { redactedFields } = facts;
    if (!Array.isArray(redactedFields) || redactedFields.length === 0 || redactedFields.length > redactionCategories.size
        || new Set(redactedFields).size !== redactedFields.length
        || !redactedFields.every(category => redactionCategories.has(category))) return false;
  }
  return priorities.has(facts.currentPriority) && Number.isSafeInteger(facts.caseVersionUtcMillis)
    && facts.caseVersionUtcMillis >= 0;
}

function allowsEvaluation(evaluation, envelope, start) {
  if (!hasFields(evaluation, evaluationFields) || evaluation.contractVersion !== '2.0'
      || evaluation.interventionPoint !== (start ? 'pre_tool_call' : 'output')
      || evaluation.sessionId !== envelope.invocationId || evaluation.invocationId !== envelope.invocationId
      || evaluation.decisionCorrelationId !== envelope.transactionId || evaluation.branchId !== 'main') return false;

  const { snapshot } = evaluation;
  const caseId = envelope.evidence.sessionAttributes['veriproof.session.subject_reference'];
  if (!hasFields(snapshot, start ? ['actionName', 'input', 'facts'] : ['actionName', 'input', 'facts', 'output'])
      || snapshot.actionName !== action || !hasFields(snapshot.input, ['caseId', 'priority'])
      || snapshot.input.caseId !== caseId || !priorities.has(snapshot.input.priority)
      || !allowsCaseFacts(snapshot.facts)) return false;

  if (start) return true;
  return hasFields(snapshot.output, ['caseId', 'priority', 'source']) && snapshot.output.caseId === caseId
    && snapshot.output.priority === snapshot.input.priority && snapshot.output.source === 'salesforce_case_update';
}

function allowsCaseTransaction(envelope, start) {
  const { invocationId, transactionId, evidence } = envelope;
  if (envelope.schemaVersion !== 1 || envelope.protocolVersion !== '1.0' || !matches(invocationId, /^[a-f0-9]{32}$/u)
      || transactionId !== `${invocationId}:${start ? 'start' : 'complete'}` || !allowsEvidence(evidence, invocationId)) return false;

  if (start) {
    const { control } = envelope;
    return hasFields(envelope, [...envelopeFields, 'evaluation', 'control'])
      && hasFields(control, ['processId', 'cursor']) && control.processId === invocationId && control.cursor === 0
      && allowsEvaluation(envelope.evaluation, envelope, true);
  }

  if (envelope.startTransactionId !== `${invocationId}:start`) return false;
  const { applicationOutcome } = envelope;
  const completionFields = [...envelopeFields, 'startTransactionId', 'applicationOutcome'];
  if (hasFields(envelope, [...completionFields, 'evaluation'])) {
    return hasFields(applicationOutcome, ['statusHint', 'execution']) && reportStatuses.has(applicationOutcome.statusHint)
      && applicationOutcome.execution === 'result_withheld' && allowsEvaluation(envelope.evaluation, envelope, false);
  }
  return hasFields(envelope, completionFields) && hasFields(applicationOutcome, ['statusHint', 'execution', 'reasonCode'])
    && applicationOutcome.statusHint === 'failed' && applicationOutcome.execution === 'not_started'
    && reportFailures.has(applicationOutcome.reasonCode);
}

export const isCasePolicyPath = path => path === startPath || path === completePath;

function matchesCredential(values, credential) {
  return values?.length === 1 && Buffer.byteLength(values[0]) === credential.length
    && timingSafeEqual(Buffer.from(values[0]), credential);
}

async function collect(chunks, maximumBytes) {
  const buffers = [];
  let size = 0;
  try {
    for await (const chunk of chunks) {
      const bytes = Buffer.from(chunk);
      buffers.push(bytes);
      size += bytes.length;
      if (size > maximumBytes) throw new RangeError('body_too_large');
    }
    return Buffer.concat(buffers, size);
  } finally {
    for (const buffer of buffers) buffer.fill(0);
  }
}

export function createCasePolicyIngress({ ingestOrigin, ingestKey, ingressToken, verifyExecution }) {
  const origin = new URL(ingestOrigin);
  if ((origin.protocol !== 'https:' && !(origin.protocol === 'http:' && origin.hostname === '127.0.0.1'))
      || origin.username || origin.password || origin.search || origin.hash || origin.pathname !== '/'
      || !matches(ingestKey, /^vp_cust_[\x21-\x7e]+$/u) || ingestKey.includes(','))
    throw new Error('Set an HTTPS Ingest origin and an application-scoped SDK key.');
  if (!matches(ingressToken, /^vp_sf_case_[A-Za-z0-9_-]{43}$/u))
    throw new Error('Set a dedicated Salesforce Case adapter token.');
  if (typeof verifyExecution !== 'function') throw new Error('Configure Salesforce execution proof verification.');
  const expected = Buffer.from(ingressToken);
  const ingestHeaders = { accept: 'application/json', 'x-api-key': ingestKey };
  return async function proxy(request, cancelled) {
    if (!isCasePolicyPath(request.url)) return { status: 404 };
    if (!matchesCredential(request.headersDistinct['x-veriproof-case-token'], expected)) return { status: 401 };
    if (!json.test(request.headers['content-type'] ?? '') || request.headers['content-encoding'])
      return { status: 415 };
    if (Number(request.headers['content-length']) > maximumRequestBytes) return { status: 413 };

    let body;
    try {
      body = await collect(request.iterator({ destroyOnReturn: false }), maximumRequestBytes);
    } catch (error) {
      return { status: error instanceof RangeError ? 413 : 400 };
    }
    const start = request.url === startPath;
    try {
      const executionSubject = await verifyExecution(request.headersDistinct[caseExecutionHeader], request.url, body);
      if (!executionSubject) return { status: 401 };
      let envelope;
      try {
        envelope = parseJson(utf8.decode(body), maximumRequestBytes);
      } catch {
        return { status: 400 };
      }
      if (!allowsCaseTransaction(envelope, start)) return { status: 400 };
      const signal = AbortSignal.any([cancelled, AbortSignal.timeout(7000)]);
      // Salesforce can run slightly ahead of Ingest. Preserve the signed millisecond timestamp.
      const startedAtMs = Number(envelope.evidence.startedAtUnixNs.slice(0, -6));
      const aheadMs = startedAtMs - Date.now();
      if (aheadMs > 2000) return { status: 400 };
      if (aheadMs > 0) await delay(aheadMs, undefined, { signal });
      const withOutcome = !start && envelope.evaluation !== undefined;
      envelope.evidence.sessionAttributes[start ? caseExecutionUserAttribute : caseOutcomeReporterAttribute] = executionSubject;
      if (start) {
        Object.assign(envelope.evidence.sessionAttributes, {
          'veriproof.session.business_context': caseWorkflowFacts.businessContext,
          'veriproof.session.risk_concerns': caseWorkflowFacts.riskConcerns,
        });
        const { redactedFields } = envelope.evaluation.snapshot.facts;
        if (redactedFields) envelope.evidence.sessionAttributes[redactedFieldsAttribute] = redactedFields.join(',');
      }
      if (withOutcome) {
        const { caseId, priority } = envelope.evaluation.snapshot.output;
        envelope.evidence.sessionAttributes[caseOutcomeDigestAttribute] = caseOutcomeDigest(envelope.invocationId, caseId, priority);
      }
      body.fill(0);
      body = Buffer.from(JSON.stringify(envelope));
      if (body.length > maximumRequestBytes) return { status: 413 };
      const response = await fetch(new URL(request.url, origin), {
        method: 'POST', body, redirect: 'error', credentials: 'omit', signal,
        headers: { ...ingestHeaders, 'content-type': 'application/json' },
      });
      if (!response.ok || !response.body || !json.test(response.headers.get('content-type') ?? '')) {
        await response.body?.cancel();
        return { status: 502 };
      }
      return { status: response.status, body: await collect(response.body, maximumResponseBytes) };
    } catch {
      return { status: 503 };
    } finally {
      body.fill(0);
    }
  };
}
