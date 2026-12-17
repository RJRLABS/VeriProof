trigger VeriProofCasePriorityBoundary on Case (before insert, before update) {
    if (Trigger.isInsert) VeriProofCasePriority.enforceInsert(Trigger.new);
    else VeriProofCasePriority.enforceUpdate(Trigger.new, Trigger.oldMap);
}
