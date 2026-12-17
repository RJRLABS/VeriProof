@IsTest
private class VeriProofCasePolicyTest {
    private static final String recoverySessionId = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';

    @TestSetup
    static void prepareCase() {
        User executor = VeriProofTestData.createMinimumAccessUser('vpcase', new Set<String>{'VeriProof_Test_Case_Executor'});
        User redactor = VeriProofTestData.createMinimumAccessUser('vpredact', new Set<String>{
            'VeriProof_Test_Case_Executor', 'VeriProof_Case_Field_Redaction'
        });
        System.runAs(executor) {
            Case seed = VeriProofTestData.insertMarkedCase('Synthetic policy boundary');
            insert new VeriProof_Case_Outcome__c(Case__c = seed.Id, Session_Id__c = recoverySessionId,
                Request_Body__c = completionBody(recoverySessionId), Delivery_Status__c = 'pending');
            List<Case> batch = new List<Case>();
            for (String disposition : new List<String>{'transformed', 'denied', 'malformed', 'duplicate', 'unchanged'}) {
                Case record = seed.clone(false, false, false, false);
                record.Subject = 'Synthetic batch ' + disposition;
                batch.add(record);
            }
            insert batch;
        }
        System.runAs(redactor) {
            VeriProofTestData.insertMarkedCase('Synthetic protected fields');
        }
    }

    @IsTest
    static void timeoutBlocksPriorityChange() {
        assertPriorityResult(Scenario.Timeout, 'unavailable', 'Low');
    }

    @IsTest
    static void malformedJsonBlocksPriorityChange() {
        assertPriorityResult(Scenario.MalformedJson, 'unavailable', 'Low');
    }

    @IsTest
    static void unrelatedAllowBlocksPriorityChange() {
        assertPriorityResult(Scenario.MismatchedDecision, 'unavailable', 'Low');
    }

    @IsTest
    static void matchedTransformSavesOnlyTheAuthorizedPriority() {
        assertPriorityResult(Scenario.Transform, 'transform', 'Medium');
    }

    @IsTest
    static void outcomeReceiptRequiresCommittedEvidenceAndAKnownStatus() {
        String body = completionBody('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
        Case record = [SELECT Id, OwnerId FROM Case WHERE Subject = 'Synthetic policy boundary'];
        User executor = [SELECT Id FROM User WHERE Id = :record.OwnerId];
        System.runAs(executor) {
            Test.setMock(HttpCalloutMock.class, new CompletionResponse());
            Test.startTest();
            for (Integer attempt = 0; attempt < 2; attempt++) {
                try {
                    VeriProofCasePolicy.complete(body);
                    Assert.fail('An incomplete outcome acknowledgment should be retried.');
                } catch (CalloutException error) {
                    Assert.areEqual('VeriProof did not confirm this transaction.', error.getMessage());
                }
            }
            VeriProofCasePolicy.complete(body);
            Test.stopTest();
        }
    }

    @IsTest
    static void exhaustedDeliveryCanBeRetriedOnlyByItsOriginalExecutor() {
        VeriProof_Case_Outcome__c report = [SELECT Id, Case__c, CreatedById FROM VeriProof_Case_Outcome__c
            WHERE Session_Id__c = :recoverySessionId];
        User executor = [SELECT Id FROM User WHERE Id = :report.CreatedById];
        User otherExecutor = [SELECT Id FROM User WHERE Id IN (SELECT OwnerId FROM Case WHERE Subject = 'Synthetic protected fields')];
        String originalBody = completionBody(recoverySessionId);
        System.runAs(executor) {
            CompletionResponse rejected = new CompletionResponse();
            Test.setMock(HttpCalloutMock.class, rejected);
            Test.startTest();
            new VeriProofCaseOutcomeJob(new List<Id>{report.Id}, 2).execute(null);
            VeriProof_Case_Outcome__c failed = [SELECT Delivery_Status__c, Request_Body__c, Evidence_Reference__c
                FROM VeriProof_Case_Outcome__c WHERE Id = :report.Id];
            Assert.areEqual('reconciliation_required', failed.Delivery_Status__c);
            Assert.areEqual(originalBody, failed.Request_Body__c);
            Assert.isNull(failed.Evidence_Reference__c);
            System.runAs(otherExecutor) {
                Assert.isTrue(FeatureManagement.checkPermission('VeriProof_Run_Case_Action'));
                Assert.isFalse(VeriProofCaseOutcomeJob.retry(recoverySessionId));
            }
            CompletionResponse acknowledged = new CompletionResponse();
            acknowledged.attempt = 2;
            acknowledged.expectedRequest = originalBody;
            Test.setMock(HttpCalloutMock.class, acknowledged);
            Assert.isTrue(VeriProofCaseOutcomeJob.retry(recoverySessionId));
            Assert.isFalse(VeriProofCaseOutcomeJob.retry(recoverySessionId));
            Test.stopTest();
            VeriProof_Case_Outcome__c recovered = [SELECT Delivery_Status__c, Request_Body__c, Evidence_Reference__c
                FROM VeriProof_Case_Outcome__c WHERE Id = :report.Id];
            Assert.areEqual('delivered', recovered.Delivery_Status__c);
            Assert.isNull(recovered.Request_Body__c);
            Assert.areEqual('fixture-revision', recovered.Evidence_Reference__c);
            Assert.areEqual('Low', [SELECT Priority FROM Case WHERE Id = :report.Case__c].Priority);
        }
    }

    private static String completionBody(String sessionId) {
        return JSON.serialize(new Map<String, Object>{
            'transactionId' => sessionId + ':complete',
            'evidence' => new Map<String, Object>{'sessionId' => sessionId, 'traceId' => sessionId}
        });
    }

    @IsTest
    static void protectedValuesNeverReachThePolicyCallout() {
        Case record = [SELECT Id, OwnerId FROM Case WHERE Subject = 'Synthetic protected fields'];
        User redactor = [SELECT Id FROM User WHERE Id = :record.OwnerId];
        VeriProofCaseFieldRedaction.Request input = new VeriProofCaseFieldRedaction.Request();
        input.caseId = record.Id;
        input.priority = 'High';
        input.socialSecurityNumber = 'synthetic-ssn-value';
        input.memberId = 'synthetic-member-value';
        input.policyNumber = 'synthetic-policy-value';
        input.bankAccountNumber = 'synthetic-bank-value';
        PolicyResponse mock = new PolicyResponse(new Map<Id, Scenario>{record.Id => Scenario.Deny});
        System.runAs(redactor) {
            Test.setMock(HttpCalloutMock.class, mock);
            Test.startTest();
            Assert.areEqual('denied', VeriProofCaseFieldRedaction.updatePriority(new List<VeriProofCaseFieldRedaction.Request>{input})[0].outcome);
            Assert.areEqual(new Set<Id>{record.Id}, mock.started.keySet());
            String body = mock.started.get(record.Id);
            for (String protectedValue : new List<String>{input.socialSecurityNumber, input.memberId, input.policyNumber, input.bankAccountNumber}) {
                Assert.isFalse(body.contains(protectedValue), 'Protected values must stay in Salesforce.');
            }
            Map<String, Object> envelope = (Map<String, Object>)JSON.deserializeUntyped(body);
            Map<String, Object> evaluation = (Map<String, Object>)envelope.get('evaluation');
            Map<String, Object> snapshot = (Map<String, Object>)evaluation.get('snapshot');
            Map<String, Object> facts = (Map<String, Object>)snapshot.get('facts');
            Assert.areEqual(new List<Object>{'social_security_number', 'member_id', 'policy_number', 'bank_account_number'},
                (List<Object>)facts.get('redactedFields'));
            Assert.areEqual(0, Limits.getDmlStatements());
            Assert.areEqual(0, Limits.getQueueableJobs());
            Test.stopTest();
        }
    }

    @IsTest
    static void ordinaryCaseExecutorCannotUseTheRedactionAction() {
        Case record = [SELECT Id, OwnerId FROM Case WHERE Subject = 'Synthetic policy boundary'];
        User executor = [SELECT Id FROM User WHERE Id = :record.OwnerId];
        VeriProofCaseFieldRedaction.Request input = new VeriProofCaseFieldRedaction.Request();
        input.caseId = record.Id;
        input.priority = 'High';
        System.runAs(executor) {
            Assert.isTrue(FeatureManagement.checkPermission('VeriProof_Run_Case_Action'));
            Test.startTest();
            Boolean refused = false;
            try {
                VeriProofCaseFieldRedaction.updatePriority(new List<VeriProofCaseFieldRedaction.Request>{input});
            } catch (Exception error) {
                refused = error.getTypeName().endsWith('RedactionPermissionException');
            }
            Assert.isTrue(refused, 'Only the dedicated redaction role can run this action.');
            Assert.areEqual(0, Limits.getCallouts());
            Assert.areEqual(0, Limits.getDmlStatements());
            Assert.areEqual(0, Limits.getQueueableJobs());
            Test.stopTest();
        }
    }

    @IsTest
    static void mixedBatchWritesAndReportsOnlyItsAuthorizedChanges() {
        Map<String, Case> fixtures = new Map<String, Case>();
        for (Case record : [SELECT Id, OwnerId, Subject FROM Case WHERE Subject LIKE 'Synthetic%']) {
            fixtures.put(record.Subject, record);
        }
        Id first = fixtures.get('Synthetic policy boundary').Id;
        Id second = fixtures.get('Synthetic batch transformed').Id;
        Id denied = fixtures.get('Synthetic batch denied').Id;
        Id malformed = fixtures.get('Synthetic batch malformed').Id;
        Id duplicate = fixtures.get('Synthetic batch duplicate').Id;
        Id unchanged = fixtures.get('Synthetic batch unchanged').Id;
        Id ownerId = fixtures.get('Synthetic policy boundary').OwnerId;
        User executor = [SELECT Id FROM User WHERE Id = :ownerId];
        Map<Id, Scenario> responses = new Map<Id, Scenario>{
            first => Scenario.Transform, denied => Scenario.Deny,
            second => Scenario.Transform, malformed => Scenario.MalformedJson
        };
        PolicyResponse mock = new PolicyResponse(responses);
        System.runAs(executor) {
            Assert.isFalse(FeatureManagement.checkPermission('VeriProof_Resume_Test_Case'));
            Assert.isFalse(FeatureManagement.checkPermission('VeriProof_Read_Test_Case'));
            Test.setMock(HttpCalloutMock.class, mock);
            Test.startTest();
            List<VeriProofCasePriority.Result> results = VeriProofCasePriority.updatePriority(new List<VeriProofCasePriority.Request>{
                new VeriProofCasePriority.Request(first, 'High', null),
                new VeriProofCasePriority.Request(denied, 'High', null),
                new VeriProofCasePriority.Request(duplicate, 'High', null),
                new VeriProofCasePriority.Request(second, 'High', null),
                new VeriProofCasePriority.Request(malformed, 'High', null),
                new VeriProofCasePriority.Request(unchanged, 'Low', null),
                new VeriProofCasePriority.Request(duplicate, 'Medium', null),
                null
            });
            Assert.areEqual(responses.keySet(), mock.started.keySet(), 'Only eligible changes should reach policy.');
            Assert.areEqual(1, Limits.getQueueableJobs(), 'Use one outcome job for the entire batch.');
            List<String> outcomes = new List<String>();
            for (VeriProofCasePriority.Result result : results) outcomes.add(result.outcome);
            Assert.areEqual(new List<String>{'transform', 'denied', 'unavailable', 'transform',
                'unavailable', 'unchanged', 'unavailable', 'unavailable'}, outcomes);
            Assert.isNotNull(results[0].sessionId);
            Assert.isNotNull(results[3].sessionId);
            Assert.areNotEqual(results[0].sessionId, results[3].sessionId);
            Test.stopTest();

            Set<Id> caseIds = new Set<Id>{first, second, denied, malformed, duplicate, unchanged};
            Map<Id, Case> saved = new Map<Id, Case>([SELECT Id, Priority FROM Case WHERE Id IN :caseIds]);
            Assert.areEqual(caseIds, saved.keySet());
            for (Id caseId : saved.keySet()) {
                Assert.areEqual(caseId == first || caseId == second ? 'Medium' : 'Low', saved.get(caseId).Priority);
            }
        }
    }

    private static void assertPriorityResult(Scenario responseMode, String outcome, String savedPriority) {
        Case record = [SELECT Id, OwnerId FROM Case WHERE Subject = 'Synthetic policy boundary'];
        User executor = [SELECT Id FROM User WHERE Id = :record.OwnerId];
        System.runAs(executor) {
            Assert.isTrue(FeatureManagement.checkPermission('VeriProof_Run_Case_Action'));
            PolicyResponse mock = new PolicyResponse(new Map<Id, Scenario>{record.Id => responseMode});
            Test.setMock(HttpCalloutMock.class, mock);
            Test.startTest();
            VeriProofCasePriority.Result answer = VeriProofCasePriority.updatePriority(new List<VeriProofCasePriority.Request>{
                new VeriProofCasePriority.Request(record.Id, 'High', null)
            })[0];
            Assert.areEqual(new Set<Id>{record.Id}, mock.started.keySet(), 'The marked Case must reach the policy callout.');
            Assert.areEqual(outcome, answer.outcome);
            if (responseMode == Scenario.Transform) {
                Assert.isNotNull(answer.sessionId);
                Assert.areEqual(1, Limits.getQueueableJobs());
            } else {
                Assert.isNull(answer.sessionId);
                Assert.areEqual(0, Limits.getDmlStatements(), 'The action must skip the Case write.');
                Assert.areEqual(0, Limits.getQueueableJobs(), 'The action must skip the outcome report.');
            }
            Test.stopTest();
            Assert.areEqual(savedPriority, [SELECT Priority FROM Case WHERE Id = :record.Id].Priority);
            if (responseMode == Scenario.Transform) {
                VeriProof_Case_Outcome__c delivered = [SELECT Case__c, Delivery_Status__c, Request_Body__c, Evidence_Reference__c
                    FROM VeriProof_Case_Outcome__c WHERE Session_Id__c = :answer.sessionId];
                Assert.areEqual(record.Id, delivered.Case__c);
                Assert.areEqual('delivered', delivered.Delivery_Status__c);
                Assert.isNull(delivered.Request_Body__c);
                Assert.areEqual('fixture-revision', delivered.Evidence_Reference__c);
            }
        }
    }

    private enum Scenario { Timeout, MalformedJson, MismatchedDecision, Transform, Deny }

    private class PolicyResponse implements HttpCalloutMock {
        private Map<Id, Scenario> responseModes;
        private Map<Id, String> started = new Map<Id, String>();

        private PolicyResponse(Map<Id, Scenario> responseModes) {
            this.responseModes = responseModes;
        }

        public HttpResponse respond(HttpRequest request) {
            Map<String, Object> body = (Map<String, Object>)JSON.deserializeUntyped(request.getBody());
            Map<String, Object> evaluation = (Map<String, Object>)body.get('evaluation');
            Map<String, Object> snapshot = (Map<String, Object>)evaluation.get('snapshot');
            Map<String, Object> input = (Map<String, Object>)snapshot.get('input');
            Id caseId = (Id)(String)input.get('caseId');
            Scenario responseMode = responseModes.get(caseId);
            Assert.isNotNull(responseMode, 'This Case must not reach the policy endpoint.');
            Boolean start = request.getEndpoint().endsWith('/v1/sdk/governed-actions/start');
            if (start) {
                Assert.isFalse(started.containsKey(caseId), 'The action must make only one policy call per Case.');
                started.put(caseId, request.getBody());
                Assert.areEqual(0, Limits.getDmlStatements(), 'Every policy call must finish before Salesforce writes.');
                if (responseMode == Scenario.Timeout) throw new CalloutException('Read timed out');
            } else {
                Assert.isTrue(request.getEndpoint().endsWith('/v1/sdk/governed-actions/complete'));
                Assert.areEqual(Scenario.Transform, responseMode, 'Only a confirmed write may queue an outcome.');
                Map<String, Object> output = (Map<String, Object>)snapshot.get('output');
                Assert.areEqual(String.valueOf(caseId), output.get('caseId'));
                Assert.areEqual('Medium', output.get('priority'));
            }

            HttpResponse response = new HttpResponse();
            response.setStatusCode(200);
            response.setBody(responseMode == Scenario.MalformedJson ? '{' : confirmedReceipt(body, start, caseId, responseMode));
            return response;
        }

        private String confirmedReceipt(Map<String, Object> body, Boolean start, Id caseId, Scenario responseMode) {
            String sessionId = (String)body.get('invocationId');
            Map<String, Object> response = new Map<String, Object>{
                'protocolVersion' => '1.0', 'schemaVersion' => 1,
                'transactionId' => body.get('transactionId'),
                'evidenceReceipt' => new Map<String, Object>{'accepted' => true, 'sessionId' => sessionId,
                    'traceId' => sessionId, 'evidenceReference' => 'fixture-revision'}
            };
            if (start) {
                Boolean transformed = responseMode == Scenario.Transform;
                Boolean denied = responseMode == Scenario.Deny;
                String verdict = denied ? 'deny' : (transformed ? 'transform' : 'allow');
                Map<String, Object> decision = new Map<String, Object>{
                    'contractVersion' => '2.0', 'degraded' => false,
                    'decisionCorrelationId' => sessionId + (responseMode == Scenario.MismatchedDecision ? ':different' : ':start'),
                    'verdict' => verdict, 'reasonCode' => 'test_policy',
                    'message' => 'Test policy decision', 'policySetRevision' => 'test-revision'
                };
                if (transformed) decision.put('replacement', new Map<String, Object>{
                    'input' => new Map<String, Object>{'caseId' => String.valueOf(caseId), 'priority' => 'Medium'}
                });
                response.put('status', denied ? 'blocked' : 'running');
                response.put('decision', decision);
                response.put('directives', new List<Object>());
            } else {
                Map<String, Object> outcome = (Map<String, Object>)body.get('applicationOutcome');
                response.put('status', outcome.get('statusHint'));
            }
            return JSON.serialize(response);
        }
    }

    private class CompletionResponse implements HttpCalloutMock {
        private Integer attempt = 0;
        private String expectedRequest;

        public HttpResponse respond(HttpRequest request) {
            if (expectedRequest != null) Assert.areEqual(expectedRequest, request.getBody());
            Map<String, Object> body = (Map<String, Object>)JSON.deserializeUntyped(request.getBody());
            Map<String, Object> receipt = (Map<String, Object>)body.get('evidence');
            receipt.put('accepted', true);
            receipt.put('alreadyProcessed', true);
            if (attempt > 0) receipt.put('evidenceReference', 'fixture-revision');
            String status = attempt == 1 ? 'running' : 'completed';
            attempt++;
            HttpResponse response = new HttpResponse();
            response.setStatusCode(200);
            response.setBody(JSON.serialize(new Map<String, Object>{
                'protocolVersion' => '1.0', 'schemaVersion' => 1, 'status' => status,
                'transactionId' => body.get('transactionId'), 'evidenceReceipt' => receipt
            }));
            return response;
        }
    }
}
