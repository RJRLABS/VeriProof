@IsTest
public class VeriProofTestData {
    public static User createUser(String alias, Set<String> permissionNames) {
        return createUser(alias, permissionNames, UserInfo.getProfileId());
    }

    public static User createMinimumAccessUser(String alias, Set<String> permissionNames) {
        Id profileId = [SELECT Id FROM Profile WHERE Name = 'Minimum Access - Salesforce' LIMIT 1].Id;
        return createUser(alias, permissionNames, profileId);
    }

    public static User createUser(String alias, Set<String> permissionNames, Id profileId) {
        String identity = alias + '-' + EncodingUtil.convertToHex(Crypto.generateAesKey(128)) + '@example.test';
        User user = new User(Alias=alias, Email=identity, Username=identity, LastName='VeriProof Test',
            ProfileId=profileId, TimeZoneSidKey='GMT', LocaleSidKey='en_US',
            EmailEncodingKey='UTF-8', LanguageLocaleKey='en_US');
        insert user;
        List<PermissionSetAssignment> assignments = new List<PermissionSetAssignment>();
        for (PermissionSet permission : [SELECT Id FROM PermissionSet WHERE Name IN :permissionNames]) {
            assignments.add(new PermissionSetAssignment(AssigneeId=user.Id, PermissionSetId=permission.Id));
        }
        Assert.areEqual(permissionNames.size(), assignments.size(), 'Install the qualification permission sets.');
        if (!assignments.isEmpty()) insert assignments;
        return user;
    }

    public static Case insertMarkedCase(String subject) {
        Case record = new Case(Subject=subject, Priority='Low', Status='New', Origin='Web', VeriProof_Pilot__c=true);
        insert record;
        return record;
    }
}
