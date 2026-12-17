global with sharing class VeriProofCasePriority {
    private static final Set<String> priorities = new Set<String>{'Low', 'Medium', 'High'};
    private static final Map<Id, String> authorizedUpdates = new Map<Id, String>();
    private static final Map<Id, String> authorizedDecisions = new Map<Id, String>();
    private static final Pattern reviewDecisionFormat = Pattern.compile('^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$');

    global class Request {
        @InvocableVariable(label='Case ID' required=true)
        global Id caseId;
        @InvocableVariable(label='Requested priority' required=true)
        global String priority;
        private List<String> redactions;

        global Request() {}

        public Request(Id caseId, String priority, List<String> redactions) {
            this.caseId = caseId;
            this.priority = priority;
            this.redactions = redactions;
        }
    }

    global class Result {
        @InvocableVariable(label='Case ID')
        global Id caseId;
        @InvocableVariable(label='Outcome')
        global String outcome;
        @InvocableVariable(label='Message')
        global String message;
        @InvocableVariable(label='VeriProof session ID')
        global String sessionId;
        @InvocableVariable(label='VeriProof review reference')
        global String reviewReference;
    }

    private class Change {
        private Case beforePolicy;
        private VeriProofCasePolicy.Evaluation evaluation;
        private Result result;
        private Change(Case record, VeriProofCasePolicy.Evaluation decision, Result answer) {
            beforePolicy = record;
            evaluation = decision;
            result = answer;
        }
    }

    @InvocableMethod(label='Update test Case priority with VeriProof'
        description='Check policy and apply an authorized priority to a VeriProof test Case.'
        callout=true)
    global static List<Result> updatePriority(List<Request> requests) {
        List<Result> results = new List<Result>();
        if (requests == null || requests.isEmpty()) return results;

        Map<Id, Integer> counts = new Map<Id, Integer>();
        for (Request request : requests) {
            Result result = new Result();
            result.caseId = request?.caseId;
            results.add(result);
            if (result.caseId != null) {
                Integer count = counts.get(result.caseId);
                counts.put(result.caseId, count == null ? 1 : count + 1);
            }
        }
        if (requests.size() > 8 || !FeatureManagement.checkPermission('VeriProof_Run_Case_Action')) {
            for (Result result : results) setOutcome(result, 'unavailable',
                'This request could not run. It did not change the Case priority.');
            return results;
        }

        Set<Id> caseIds = counts.keySet();
        Map<Id, Case> visible = new Map<Id, Case>([
            SELECT Id, Priority, IsClosed, LastModifiedDate, VeriProof_Pilot__c
            FROM Case WHERE Id IN :caseIds WITH USER_MODE
        ]);
        List<Change> changes = new List<Change>();
        for (Integer index = 0; index < requests.size(); index++) {
            Request request = requests[index];
            Result result = results[index];
            Case current = visible.get(result.caseId);
            if (current == null || !current.VeriProof_Pilot__c || current.IsClosed
                || counts.get(result.caseId) != 1 || !priorities.contains(request.priority)) {
                setOutcome(result, 'unavailable', 'Choose one open test Case and a valid priority.');
                continue;
            }
            if (current.Priority == request.priority) {
                setOutcome(result, 'unchanged', 'The Case already has the requested priority.');
                continue;
            }
            try {
                VeriProofCasePolicy.Evaluation evaluation =
                    VeriProofCasePolicy.evaluate(current, request.priority, request.redactions);
                result.sessionId = evaluation.sessionId;
                result.reviewReference = evaluation.reviewReference;
                if (evaluation.verdict == 'deny') {
                    setOutcome(result, 'denied', evaluation.message);
                } else if (evaluation.verdict == 'escalate') {
                    setOutcome(result, 'review_required', 'Review is pending. This request has not changed the Case priority.');
                } else if (!priorities.contains(evaluation.priority)) {
                    setOutcome(result, 'unavailable', 'VeriProof returned a priority this Case cannot use.');
                } else {
                    changes.add(new Change(current, evaluation, result));
                }
            } catch (CalloutException error) {
                setOutcome(result, 'unavailable', 'This request did not change the Case priority. VeriProof could not confirm the policy decision.');
            }
        }
        if (!changes.isEmpty()) applyChanges(changes);
        return results;
    }

    private static void applyChanges(List<Change> changes) {
        Set<Id> requestedIds = new Set<Id>();
        for (Change change : changes) requestedIds.add(change.beforePolicy.Id);
        Map<Id, Case> current = new Map<Id, Case>([
            SELECT Id, Priority, IsClosed, LastModifiedDate, VeriProof_Pilot__c
            FROM Case WHERE Id IN :requestedIds WITH USER_MODE FOR UPDATE
        ]);
        List<Case> writes = new List<Case>();
        List<Change> attempted = new List<Change>();
        List<VeriProof_Case_Outcome__c> reports = new List<VeriProof_Case_Outcome__c>();
        for (Change change : changes) {
            Case locked = current.get(change.beforePolicy.Id);
            if (locked == null || !locked.VeriProof_Pilot__c || locked.IsClosed
                || locked.Priority != change.beforePolicy.Priority
                || locked.LastModifiedDate != change.beforePolicy.LastModifiedDate) {
                setOutcome(change.result, 'changed', 'The Case changed during the policy check. Refresh it before trying again.');
                reports.add(change.evaluation.report('case_changed', null));
                continue;
            }
            if (locked.Priority == change.evaluation.priority) {
                setOutcome(change.result, 'unchanged', 'The Case already has the priority set by policy.');
                reports.add(change.evaluation.report('case_already_set', null));
                continue;
            }
            writes.add(new Case(Id=locked.Id, Priority=change.evaluation.priority));
            attempted.add(change);
        }
        if (!writes.isEmpty()) {
            Map<Id, Case> applied = writeAuthorized(writes);
            for (Change change : attempted) {
                Case updated = applied.get(change.beforePolicy.Id);
                if (updated != null) {
                    String message = 'Case priority changed to ' + updated.Priority + '.';
                    if (change.evaluation.verdict == 'warn') message += ' ' + change.evaluation.message;
                    setOutcome(change.result, change.evaluation.verdict == 'allow' ? 'updated' : change.evaluation.verdict,
                        message);
                    reports.add(change.evaluation.report(null, updated));
                } else {
                    setOutcome(change.result, 'failed', 'Salesforce could not save the Case priority.');
                    reports.add(change.evaluation.report('case_write_refused', null));
                }
            }
        }
        VeriProofCaseOutcomeJob.enqueueReports(reports);
    }

    private static Map<Id, Case> writeAuthorized(List<Case> writes) {
        List<Database.SaveResult> results;
        try {
            for (Case change : writes) {
                authorizedUpdates.put(change.Id, change.Priority);
                if (change.VeriProof_Applied_Decision__c != null)
                    authorizedDecisions.put(change.Id, change.VeriProof_Applied_Decision__c);
            }
            results = Database.update(writes, false, AccessLevel.USER_MODE);
        } finally {
            authorizedUpdates.clear();
            authorizedDecisions.clear();
        }
        Set<Id> savedIds = new Set<Id>();
        for (Database.SaveResult result : results) if (result.isSuccess()) savedIds.add(result.getId());
        Map<Id, Case> applied = new Map<Id, Case>([
            SELECT Id, Priority FROM Case WHERE Id IN :savedIds WITH USER_MODE
        ]);
        for (Case change : writes) {
            if (savedIds.contains(change.Id) && applied.get(change.Id)?.Priority != change.Priority)
                throw new CaseBoundaryException('Salesforce could not confirm the authorized priority.');
        }
        return applied;
    }

    public static String applyReviewed(Id caseId, String currentPriority, String proposedPriority, Long caseVersion, String decisionId,
            Long expiresAt) {
        if (!FeatureManagement.checkPermission('VeriProof_Resume_Test_Case')) return 'worker_not_authorized';
        Long now = System.now().getTime();
        if (caseId == null || caseId.getSobjectType() != Case.SObjectType || caseVersion == null || caseVersion <= 0
            || !priorities.contains(currentPriority) || !priorities.contains(proposedPriority) || proposedPriority == currentPriority
            || decisionId == null || !reviewDecisionFormat.matcher(decisionId).matches()
            || expiresAt == null || expiresAt <= now || expiresAt > now + 15000)
            return 'invalid_case_binding';
        List<Case> selected = [
            SELECT Id, Priority, IsClosed, LastModifiedDate, VeriProof_Pilot__c, VeriProof_Applied_Decision__c
            FROM Case WHERE Id = :caseId WITH USER_MODE FOR UPDATE
        ];
        if (selected.isEmpty() || !selected[0].VeriProof_Pilot__c) return 'test_case_unavailable';
        Case target = selected[0];
        if (target.VeriProof_Applied_Decision__c == decisionId)
            return target.Priority == proposedPriority ? 'already_applied' : 'test_case_changed';
        if (target.IsClosed || target.Priority != currentPriority || target.LastModifiedDate.getTime() != caseVersion
            || expiresAt <= System.now().getTime())
            return 'test_case_changed';
        if (writeAuthorized(new List<Case>{ new Case(Id=caseId, Priority=proposedPriority,
                VeriProof_Applied_Decision__c=decisionId) }).isEmpty()) return 'case_write_refused';
        if ([SELECT VeriProof_Applied_Decision__c FROM Case WHERE Id = :caseId WITH USER_MODE].VeriProof_Applied_Decision__c != decisionId)
            throw new CaseBoundaryException('Salesforce could not confirm the review receipt.');
        return 'applied';
    }

    public static void enforceInsert(List<Case> incoming) {
        for (Case record : incoming) {
            if (record.VeriProof_Applied_Decision__c != null)
                record.VeriProof_Applied_Decision__c.addError('VeriProof records the applied review decision.');
        }
    }

    public static void enforceUpdate(List<Case> incoming, Map<Id, Case> saved) {
        for (Case record : incoming) {
            Case prior = saved.get(record.Id);
            if (prior.VeriProof_Pilot__c && !record.VeriProof_Pilot__c) {
                record.addError('The VeriProof test Case flag cannot be cleared.');
            } else if ((prior.VeriProof_Pilot__c || record.VeriProof_Pilot__c)
                && prior.Priority != record.Priority && authorizedUpdates.get(record.Id) != record.Priority) {
                record.Priority.addError('Use the VeriProof Case action to change priority.');
            }
            if (prior.VeriProof_Applied_Decision__c != record.VeriProof_Applied_Decision__c
                && (!authorizedDecisions.containsKey(record.Id) || authorizedDecisions.get(record.Id) != record.VeriProof_Applied_Decision__c))
                record.VeriProof_Applied_Decision__c.addError('VeriProof records the applied review decision.');
        }
    }

    private static void setOutcome(Result result, String outcome, String message) {
        result.outcome = outcome;
        result.message = message;
    }

    private class CaseBoundaryException extends Exception {}
}
