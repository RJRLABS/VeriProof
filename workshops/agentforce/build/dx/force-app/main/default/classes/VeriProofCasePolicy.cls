public with sharing class VeriProofCasePolicy {
    private static final String path = '/v1/sdk/governed-actions/';
    private static final String route = 'callout:VeriProof_Case_Policy' + path;
    private static final String actionName = 'salesforce.case.update_priority';
    private static final Integer timeoutMilliseconds = 8000;
    private static final Pattern sessionFormat = Pattern.compile('^[a-f0-9]{32}$');
    // Salesforce resolves this unique name to the org-managed signing key.
    private static final String executionSigningAlias = 'VeriProof_Case_Execution';
    private static final Set<String> outcomeReceiptStatuses = new Set<String>{
        'completed', 'completed_with_warning', 'transformed', 'failed', 'blocked', 'review_required', 'review_context_required'
    };

    public class Evaluation {
        public String sessionId { get; private set; }
        public String verdict { get; private set; }
        public String message { get; private set; }
        public String priority { get; private set; }
        public String reviewReference { get; private set; }
        private Map<String, Object> evidence;
        private Map<String, Object> input;
        private Map<String, Object> facts;

        private Evaluation(Case current, String proposed, List<String> redactions) {
            sessionId = randomHex();
            priority = proposed;
            evidence = new Map<String, Object>{
                'traceId' => sessionId,
                'sessionId' => sessionId,
                'rootSpanId' => randomHex().substring(0, 16),
                'actionSpanId' => randomHex().substring(0, 16),
                'actionName' => actionName,
                'startedAtUnixNs' => String.valueOf(Datetime.now().getTime()) + '000000',
                'sessionAttributes' => new Map<String, Object>{
                    'veriproof.session.display_name' => 'Salesforce Case priority',
                    'veriproof.session.subject_reference' => String.valueOf(current.Id)
                }
            };
            input = new Map<String, Object>{'caseId' => String.valueOf(current.Id), 'priority' => proposed};
            facts = new Map<String, Object>{
                'currentPriority' => current.Priority, 'caseVersionUtcMillis' => current.LastModifiedDate.getTime()
            };
            if (redactions != null && !redactions.isEmpty()) facts.put('redactedFields', redactions);
        }

        private Map<String, Object> envelope(String stage) {
            return new Map<String, Object>{
                'schemaVersion' => 1, 'protocolVersion' => '1.0',
                'transactionId' => sessionId + ':' + stage, 'invocationId' => sessionId, 'evidence' => evidence
            };
        }

        private Map<String, Object> snapshot(String stage, Map<String, Object> output) {
            Map<String, Object> captured = new Map<String, Object>{'actionName' => actionName, 'input' => input, 'facts' => facts};
            if (output != null) captured.put('output', output);
            return new Map<String, Object>{
                'contractVersion' => '2.0', 'interventionPoint' => stage == 'start' ? 'pre_tool_call' : 'output',
                'sessionId' => sessionId, 'decisionCorrelationId' => sessionId + ':' + stage,
                'invocationId' => sessionId, 'branchId' => 'main', 'snapshot' => captured
            };
        }

        public VeriProof_Case_Outcome__c report(String failure, Case savedCase) {
            Map<String, Object> body = envelope('complete');
            body.put('startTransactionId', sessionId + ':start');
            String status = 'failed';
            if (savedCase != null) {
                Map<String, Object> output = new Map<String, Object>{
                    'caseId' => String.valueOf(savedCase.Id), 'priority' => savedCase.Priority,
                    'source' => 'salesforce_case_update'
                };
                body.put('evaluation', snapshot('complete', output));
                status = verdict == 'warn' ? 'completed_with_warning'
                    : (verdict == 'transform' ? 'transformed' : 'completed');
            }
            Map<String, Object> outcome = new Map<String, Object>{
                'statusHint' => status, 'execution' => savedCase == null ? 'not_started' : 'result_withheld'
            };
            if (failure != null) outcome.put('reasonCode', failure);
            body.put('applicationOutcome', outcome);
            return new VeriProof_Case_Outcome__c(Case__c = (Id)(String)input.get('caseId'),
                Session_Id__c = sessionId, Request_Body__c = JSON.serialize(body));
        }
    }

    public static Evaluation evaluate(Case current, String proposed, List<String> redactions) {
        Evaluation evaluation = new Evaluation(current, proposed, redactions);
        Map<String, Object> body = evaluation.envelope('start');
        body.put('evaluation', evaluation.snapshot('start', null));
        body.put('control', new Map<String, Object>{'processId' => evaluation.sessionId, 'cursor' => 0});
        Map<String, Object> response = send('start', JSON.serialize(body), evaluation.sessionId);
        try {
            return acceptStart(evaluation, response, current.Id);
        } catch (CalloutException error) {
            throw reportRefusal('start', evaluation.sessionId, 'decision_contract_rejected', null, null);
        }
    }

    private static Evaluation acceptStart(Evaluation evaluation, Map<String, Object> response, Id caseId) {
        String correlation = evaluation.sessionId + ':start';
        requireEvidenceReceipt(response, correlation, evaluation.sessionId, evaluation.sessionId);
        Map<String, Object> decision = valueMap(response.get('decision'));
        if (!'2.0'.equals(text(decision.get('contractVersion')))
            || decision.get('degraded') != false || !correlation.equals(text(decision.get('decisionCorrelationId')))
            || String.isBlank(text(decision.get('reasonCode'))) || String.isBlank(text(decision.get('message')))) {
            throw refusal();
        }
        evaluation.verdict = text(decision.get('verdict'));
        evaluation.message = text(decision.get('message'));
        String status = text(response.get('status'));
        if ('deny'.equals(evaluation.verdict) && 'blocked'.equals(status)) return evaluation;
        if ('escalate'.equals(evaluation.verdict) && 'review_required'.equals(status)) {
            evaluation.reviewReference = text(decision.get('reviewReference'));
            if (String.isBlank(evaluation.reviewReference)) throw refusal();
            return evaluation;
        }
        if (!'running'.equals(status) || !new Set<String>{'allow', 'warn', 'transform'}.contains(evaluation.verdict)
            || String.isBlank(text(decision.get('policySetRevision')))) throw refusal();
        requirePermittedDirectives(response.get('directives'));
        if ('transform'.equals(evaluation.verdict)) {
            Map<String, Object> replacement = valueMap(valueMap(decision.get('replacement')).get('input'));
            if (replacement.size() != 2 || !String.valueOf(caseId).equals(text(replacement.get('caseId')))
                || String.isBlank(text(replacement.get('priority')))) throw refusal();
            evaluation.priority = text(replacement.get('priority'));
            evaluation.input = replacement;
        }
        return evaluation;
    }

    public static String complete(String body) {
        Map<String, Object> request = valueMap(JSON.deserializeUntyped(body));
        Map<String, Object> evidence = valueMap(request.get('evidence'));
        String sessionId = text(evidence.get('sessionId'));
        Map<String, Object> response = send('complete', body, sessionId);
        String reference = requireEvidenceReceipt(response,
            text(request.get('transactionId')), sessionId, text(evidence.get('traceId')));
        if (!outcomeReceiptStatuses.contains(text(response.get('status')))) throw refusal();
        return reference;
    }

    private static String requireEvidenceReceipt(Map<String, Object> response, String transactionId, String sessionId, String traceId) {
        Map<String, Object> receipt = valueMap(response.get('evidenceReceipt'));
        String reference = text(receipt.get('evidenceReference'));
        if (!'1.0'.equals(text(response.get('protocolVersion'))) || response.get('schemaVersion') != 1
            || String.isBlank(transactionId) || !transactionId.equals(text(response.get('transactionId')))
            || receipt.get('accepted') != true || String.isBlank(reference) || reference.length() > 255
            || String.isBlank(sessionId) || !sessionId.equals(text(receipt.get('sessionId')))
            || String.isBlank(traceId) || !traceId.equals(text(receipt.get('traceId')))) throw refusal();
        return reference;
    }

    private static void requirePermittedDirectives(Object values) {
        if (!(values instanceof List<Object>)) throw refusal();
        for (Object value : (List<Object>)values) {
            String action = text(valueMap(value).get('action'));
            if (!'warn'.equals(action)) throw refusal();
        }
    }

    private static Map<String, Object> send(String stage, String body, String sessionId) {
        Long startedAt = System.now().getTime();
        HttpRequest request = new HttpRequest();
        request.setEndpoint(route + stage);
        request.setMethod('POST');
        request.setHeader('Accept', 'application/json');
        request.setHeader('Content-Type', 'application/json');
        try {
            request.setHeader('X-VeriProof-Case-Execution', executionProof(stage, body));
        } catch (CalloutException error) {
            throw reportRefusal(stage, sessionId, 'execution_proof_failed', System.now().getTime() - startedAt, null);
        }
        request.setTimeout(timeoutMilliseconds);
        request.setBody(body);
        HttpResponse response;
        try {
            response = new Http().send(request);
        } catch (CalloutException error) {
            throw reportRefusal(stage, sessionId, 'callout_failed', System.now().getTime() - startedAt, null);
        }
        Integer status = response.getStatusCode();
        Long elapsed = System.now().getTime() - startedAt;
        if (status != 200) throw reportRefusal(stage, sessionId, 'unexpected_http_status', elapsed, status);
        String responseBody = response.getBody();
        if (responseBody == null || responseBody.length() > 200000)
            throw reportRefusal(stage, sessionId, 'invalid_response_body', elapsed, status);
        Object content;
        try {
            content = JSON.deserializeUntyped(responseBody);
        } catch (JSONException error) {
            throw reportRefusal(stage, sessionId, 'invalid_response_body', elapsed, status);
        }
        if (!(content instanceof Map<String, Object>))
            throw reportRefusal(stage, sessionId, 'invalid_response_body', elapsed, status);
        // Enforce the total Case action budget even if the HTTP layer returns a late response.
        elapsed = System.now().getTime() - startedAt;
        if (elapsed >= timeoutMilliseconds) throw reportRefusal(stage, sessionId, 'response_deadline_exceeded', elapsed, status);
        return (Map<String, Object>)content;
    }

    private static String executionProof(String stage, String body) {
        // Unit tests use HttpCalloutMock in orgs that have no integration signing certificate.
        if (Test.isRunningTest()) return 'mock-execution-proof';

        try {
            String organization = UserInfo.getOrganizationId();
            Auth.JWT claims = new Auth.JWT();
            claims.setIss(organization);
            claims.setAud('urn:veriproof:salesforce:case-policy:v1');
            claims.setSub(sha256(organization + ':' + UserInfo.getUserId()));
            claims.setNbfClockSkew(0);
            claims.setValidityLength(60);
            claims.setAdditionalClaims(new Map<String, Object>{
                'issued_at' => System.now().getTime() / 1000,
                'action_path' => path + stage,
                'request_sha256' => sha256(body)
            });
            return new Auth.JWS(claims, executionSigningAlias).getCompactSerialization();
        } catch (Exception error) {
            throw refusal();
        }
    }

    private static String sha256(String content) {
        return EncodingUtil.convertToHex(Crypto.generateDigest('SHA-256', Blob.valueOf(content)));
    }

    private static Map<String, Object> valueMap(Object value) {
        if (!(value instanceof Map<String, Object>)) throw refusal();
        return (Map<String, Object>)value;
    }

    private static String text(Object value) {
        return value instanceof String ? (String)value : null;
    }

    private static String randomHex() {
        return EncodingUtil.convertToHex(Crypto.generateAesKey(128));
    }

    private static CalloutException refusal() {
        return new CalloutException('VeriProof did not confirm this transaction.');
    }

    private static CalloutException reportRefusal(String stage, String sessionId, String reason, Long elapsed, Integer status) {
        System.debug(LoggingLevel.WARN, JSON.serialize(new Map<String, Object>{
            'route' => 'veriproof_case_policy', 'phase' => stage, 'reasonCode' => reason,
            'sessionId' => sessionId != null && sessionFormat.matcher(sessionId).matches() ? sessionId : null,
            'elapsedMs' => elapsed, 'httpStatus' => status
        }));
        return refusal();
    }
}
