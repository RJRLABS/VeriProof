package veriproof.salesforce_test_case_priority

import rego.v1

default allow := false
default applicable := false

applicable if { input.snapshot.actionName == "salesforce.case.update_priority" }
allow if { not applicable }
allow if { input.snapshot.input.priority in {"Low", "Medium"} }

violations contains "High priority is unavailable for this test Case." if {
    applicable
    input.snapshot.input.priority == "High"
}

violations contains "This test Case requires a valid priority." if {
    applicable
    not input.snapshot.input.priority in {"Low", "Medium", "High"}
}

vp_result := {
    "allow": allow,
    "applicable": applicable,
    "violations": sort(violations),
    "message": concat(" ", sort(violations)),
}
