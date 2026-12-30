import com.veriproof.sdk.GovernOptions;
import com.veriproof.sdk.Veriproof;
import java.util.Locale;
import java.util.Map;

public class RefundAgent {
    public static void main(String[] args) throws Exception {
        try (var vp = Veriproof.fromEnvironment()) {
            var order = Map.<String, Object>of("order_id", "TEST-40", "amount", 40);
            var options = GovernOptions.builder()
                    .facts(Map.of("refund_amount", order.get("amount"))) // US dollars
                    .build();
            var result = vp.govern("refund.issue", order, call -> {
                // Only this callback simulates the payment. No money moves.
                return Map.of("refund_id", "SIM-" + call.input().get("order_id"));
            }, options);
            System.out.println("Status: " + result.status().toString().toLowerCase(Locale.ROOT));
            System.out.println("Session ID: " + result.sessionId());
        }
    }
}
