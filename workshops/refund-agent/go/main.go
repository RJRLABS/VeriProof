package main

import (
	"context"
	"fmt"
	"log"

	veriproof "veriproof.app/sdk/go"
)

type Order = map[string]any

func main() {
	vp, err := veriproof.FromEnv()
	if err != nil {
		log.Fatal(err)
	}
	ctx := context.Background()
	order := Order{"order_id": "TEST-40", "amount": 40}
	options := veriproof.GovernOptions{Facts: Order{"refund_amount": order["amount"]}} // US dollars
	result := veriproof.Govern(ctx, vp, "refund.issue", order,
		func(ctx context.Context, call veriproof.GovernedActionContext[Order]) (Order, error) {
			if err := ctx.Err(); err != nil {
				return nil, err
			}
			// Only this callback simulates the payment. No money moves.
			return Order{"refund_id": fmt.Sprint("SIM-", call.Input["order_id"])}, nil
		}, options)
	if err := vp.Shutdown(ctx); err != nil {
		log.Fatal(err)
	}
	fmt.Println("Status:", result.Status)
	fmt.Println("Session ID:", result.SessionID)
}
