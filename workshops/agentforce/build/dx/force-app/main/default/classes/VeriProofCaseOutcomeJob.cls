public with sharing class VeriProofCaseOutcomeJob implements Queueable, Database.AllowsCallouts {
    private static final String pendingStatus = 'pending';
    private static final String deliveredStatus = 'delivered';
    private static final String reconciliationStatus = 'reconciliation_required';
    private static final Integer lastAttempt = 2;
    private static final Pattern sessionFormat = Pattern.compile('^[a-f0-9]{32}$');
    private final List<Id> reportIds;
    private final Integer attempt;

    @TestVisible
    private VeriProofCaseOutcomeJob(List<Id> reportIds, Integer attempt) {
        this.reportIds = reportIds;
        this.attempt = attempt;
    }

    public static void enqueueReports(List<VeriProof_Case_Outcome__c> reports) {
        if (reports.isEmpty()) return;
        for (VeriProof_Case_Outcome__c report : reports) report.Delivery_Status__c = pendingStatus;
        // The private records and the job commit with the Case write.
        insert as system reports;
        System.enqueueJob(new VeriProofCaseOutcomeJob(new List<Id>(new Map<Id, VeriProof_Case_Outcome__c>(reports).keySet()), 0));
    }

    public static Boolean retry(String sessionId) {
        if (!FeatureManagement.checkPermission('VeriProof_Run_Case_Action') || sessionId == null
            || !sessionFormat.matcher(sessionId).matches()) return false;
        List<VeriProof_Case_Outcome__c> found = [
            SELECT Id, Case__c, Delivery_Status__c FROM VeriProof_Case_Outcome__c
            WHERE Session_Id__c = :sessionId AND CreatedById = :UserInfo.getUserId() FOR UPDATE
        ];
        if (found.isEmpty() || found[0].Delivery_Status__c != reconciliationStatus || found[0].Case__c == null) return false;
        VeriProof_Case_Outcome__c report = found[0];
        if ([SELECT COUNT() FROM Case WHERE Id = :report.Case__c AND VeriProof_Pilot__c = true WITH USER_MODE] == 0) return false;
        report.Delivery_Status__c = pendingStatus;
        update as system report;
        System.enqueueJob(new VeriProofCaseOutcomeJob(new List<Id>{report.Id}, 0));
        return true;
    }

    public void execute(QueueableContext context) {
        List<Id> pending = new List<Id>();
        List<VeriProof_Case_Outcome__c> updates = new List<VeriProof_Case_Outcome__c>();
        for (VeriProof_Case_Outcome__c report : [
            SELECT Id, Request_Body__c FROM VeriProof_Case_Outcome__c
            WHERE Id IN :reportIds AND Delivery_Status__c = :pendingStatus AND CreatedById = :UserInfo.getUserId()
        ]) {
            try {
                report.Evidence_Reference__c = VeriProofCasePolicy.complete(report.Request_Body__c);
                report.Delivery_Status__c = deliveredStatus;
                report.Request_Body__c = null;
                updates.add(report);
            } catch (CalloutException error) {
                if (attempt < lastAttempt) {
                    pending.add(report.Id);
                } else {
                    report.Delivery_Status__c = reconciliationStatus;
                    updates.add(report);
                }
            }
        }
        if (!updates.isEmpty()) update as system updates;
        if (!pending.isEmpty()) System.enqueueJob(new VeriProofCaseOutcomeJob(pending, attempt + 1), 1);
    }
}
