import com.fasterxml.jackson.databind.ObjectMapper;
import com.veriproof.sdk.GovernOptions;
import com.veriproof.sdk.GovernedStatus;
import com.veriproof.sdk.Veriproof;
import com.veriproof.sdk.testing.TestPolicyDecision;
import com.veriproof.sdk.VeriproofTestHarness;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

public class Cancel {
    record Outcome(GovernedStatus status, int calls) {}

    static Outcome cancel(Veriproof vp) throws Exception {
        var order = Map.<String, Object>of("order_id", "A17", "refund_amount", 120);
        var calls = new AtomicInteger();
        var result = vp.govern("order.cancel", order, call -> {
            calls.incrementAndGet();
            return Map.of("cancelled", call.input().get("order_id"),
                          "refund", call.input().get("refund_amount"));
        }, GovernOptions.builder().facts(Map.of("refund_amount", order.get("refund_amount"))).build());
        System.out.println("Session: " + result.sessionId());
        System.out.printf("%s | calls: %d | execution: %s | receipt: %s%n",
                result.status(), calls.get(), result.execution(), result.value());
        return new Outcome(result.status(), calls.get());
    }

    public static void main(String[] args) throws Exception {
        if (args.length == 1 && args[0].equals("--live")) {
            try (var vp = Veriproof.fromEnvironment()) {
                cancel(vp);
            }
            return;
        }
        var capped = Map.of("order_id", "A17", "refund_amount", 90);
        var cap = TestPolicyDecision.transform(new ObjectMapper().valueToTree(Map.of("input", capped)));
        var allow = TestPolicyDecision.allow();
        record Case(TestPolicyDecision decision, TestPolicyDecision release, GovernedStatus status, int calls) {}
        for (var test : List.of(
                new Case(allow, allow, GovernedStatus.COMPLETED, 1),
                new Case(cap, allow, GovernedStatus.TRANSFORMED, 1),
                new Case(TestPolicyDecision.deny("Already shipped"), allow, GovernedStatus.BLOCKED, 0),
                new Case(TestPolicyDecision.reviewRequired(), allow, GovernedStatus.REVIEW_REQUIRED, 0),
                new Case(allow, TestPolicyDecision.deny("Private receipt"), GovernedStatus.BLOCKED, 1))) {
            try (var local = new VeriproofTestHarness().respondWith(test.decision(), test.release())) {
                var result = cancel(local.veriproof());
                if (!result.equals(new Outcome(test.status(), test.calls())))
                    throw new AssertionError(result);
            }
        }
    }
}
