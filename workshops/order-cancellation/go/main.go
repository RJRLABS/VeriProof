package main

import (
	"context"
	"fmt"
	"log"
	"os"

	veriproof "veriproof.app/sdk/go"
)

type Order = map[string]any

func cancel(vp *veriproof.Veriproof) (string, int) {
	ctx := context.Background()
	order := Order{"order_id": "A17", "refund_amount": 120}
	calls := 0
	result := veriproof.Govern(ctx, vp, "order.cancel", order,
		func(ctx context.Context, call veriproof.GovernedActionContext[Order]) (Order, error) {
			if err := ctx.Err(); err != nil {
				return nil, err
			}
			calls++
			return Order{"cancelled": call.Input["order_id"], "refund": call.Input["refund_amount"]}, nil
		}, veriproof.GovernOptions{Facts: map[string]any{"refund_amount": order["refund_amount"]}})
	if err := vp.Shutdown(ctx); err != nil {
		log.Fatal(err)
	}
	execution := "-"
	if result.Execution != nil {
		execution = string(*result.Execution)
	}
	fmt.Println("Session:", result.SessionID)
	fmt.Printf("%s | calls: %d | execution: %s | receipt: %v\n", result.Status, calls, execution, result.Value)
	return string(result.Status), calls
}

func main() {
	if len(os.Args) == 2 && os.Args[1] == "--live" {
		vp, err := veriproof.FromEnv()
		if err != nil {
			log.Fatal(err)
		}
		cancel(vp)
		return
	}
	capRefund := veriproof.TestPolicyTransform(Order{"order_id": "A17", "refund_amount": 90})
	for _, test := range []struct {
		decision, release veriproof.TestPolicyDecision
		status            string
		calls             int
	}{
		{veriproof.TestPolicyAllow(), veriproof.TestPolicyAllow(), "completed", 1},
		{capRefund, veriproof.TestPolicyAllow(), "transformed", 1},
		{veriproof.TestPolicyDeny(), veriproof.TestPolicyAllow(), "blocked", 0},
		{veriproof.TestPolicyReviewRequired(), veriproof.TestPolicyAllow(), "review_required", 0},
		{veriproof.TestPolicyAllow(), veriproof.TestPolicyDeny(), "blocked", 1},
	} {
		local := veriproof.NewTestHarness().RespondWith(test.decision).RespondWith(test.release)
		status, calls := cancel(local.Veriproof)
		if status != test.status || calls != test.calls {
			log.Fatal("unexpected result for ", test.decision.Verdict)
		}
	}
}
