global with sharing class VeriProofCaseFieldRedaction {
    global class Request {
        @InvocableVariable(label='Case ID' required=true)
        global Id caseId;
        @InvocableVariable(label='Requested priority' required=true)
        global String priority;
        @InvocableVariable(label='Social Security number')
        global String socialSecurityNumber;
        @InvocableVariable(label='Member ID')
        global String memberId;
        @InvocableVariable(label='Policy number')
        global String policyNumber;
        @InvocableVariable(label='Bank account number')
        global String bankAccountNumber;
    }

    @InvocableMethod(label='Update test Case priority with field redaction'
        description='Remove protected field values before requesting a VeriProof policy decision.'
        callout=true)
    global static List<VeriProofCasePriority.Result> updatePriority(List<Request> requests) {
        if (!FeatureManagement.checkPermission('VeriProof_Use_Case_Field_Redaction'))
            throw new RedactionPermissionException('You don’t have permission to run this test Case action.');
        List<VeriProofCasePriority.Request> changes = new List<VeriProofCasePriority.Request>();
        if (requests != null) {
            for (Request source : requests) {
                List<String> redactions = new List<String>();
                if (!String.isBlank(source?.socialSecurityNumber)) redactions.add('social_security_number');
                if (!String.isBlank(source?.memberId)) redactions.add('member_id');
                if (!String.isBlank(source?.policyNumber)) redactions.add('policy_number');
                if (!String.isBlank(source?.bankAccountNumber)) redactions.add('bank_account_number');
                changes.add(new VeriProofCasePriority.Request(source?.caseId, source?.priority, redactions));
            }
        }
        return VeriProofCasePriority.updatePriority(changes);
    }

    private class RedactionPermissionException extends Exception {}
}
