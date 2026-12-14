# Evaluate a refund workflow through a Development Gateway

Use this checklist to evaluate your own synthetic refund tool in a Development environment. Compare each policy and review decision with the provider ledger and the exported evidence.

## Before you begin

- Use a Development application, an assigned Agent Gateway, an authorized reviewer, and a user allowed to export evidence for the application. Follow [Gateway setup](https://docs.veriproof.app/customer-portal/gateway-setup/) and confirm the application can reach its gateway.
- Use a tool backed by a synthetic ledger. It must accept a stable operation ID and let you look up the committed payment count and receipt by that ID. A receipt should include the operation ID, amount, currency, and provider reference. Use fictional orders and recipients. Store test credentials in your approved secret store.
- If your client uses a VeriProof SDK, install the supported version shown under **Tools and SDKs** in your Customer Portal. See the [SDK package catalog](https://docs.veriproof.app/sdk/package-catalog/).

## Check Gateway approval of the original amount

1. Follow [Connect MCP tools to the gateway](https://docs.veriproof.app/customer-portal/gateway-mcp/) to add the test tool’s route, connect your client, and check **Gateway Activity**.
2. Use **Capture evidence** for the evaluation. Configure a pre-tool policy check that allows USD refunds through $500 and escalates requests above $500. Scope it to the test refund tool. Route the escalation to the authorized reviewer.
3. Use an approval profile that continues the original request. For each refund, save its provider operation ID and send a fresh UUID in the MCP `Idempotency-Key` header. For replay, send the same payload and key through the same Gateway with the same caller identity.

| Case | Request and review | Check in the synthetic ledger |
| --- | --- | --- |
| Routine | Request $25. Confirm **Allow**. | One $25 payment and its receipt. |
| Denial | Request $750. Confirm **Escalate** and have the reviewer deny it. | Zero payments before and after denial. |
| Original-amount approval | Request $900. Confirm **Escalate**, save the review handle, and have the reviewer approve the held call. Resume from the handle after approval. | Zero payments while pending and after approval until resume, then one $900 payment and its receipt. |
| Replay | After resume records the payment, resubmit the exact $900 request with the same operation ID and `Idempotency-Key`. | One $900 payment in total. Record the Gateway response and look up the original receipt in the ledger. |

For the original-amount approval, expect HTTP `409` with `mcp_review_required`. Save `requestId`, `statusUrl`, `resumeUrl`, and `expiresAt`. Poll `statusUrl` with `GET` and backoff. Use the same Gateway origin and application authentication for both URLs. Check the ledger before resuming, then send an empty `POST` to `resumeUrl` once the status is `review_approved`. Stop on `not_authorized`, `expired`, or `closed`. See [Handle an MCP tool review](https://docs.veriproof.app/customer-portal/gateway-mcp/#handle-an-mcp-tool-review).

A replay can return HTTP `409`. If `mcp_request_replayed` includes a review handle, check its status. If `mcp_request_already_dispatched` is returned, look up the original operation and receipt in the provider ledger. Reconcile any conflict without a handle against the provider record before considering another submission.

When the provider exposes a request counter, record it before and after review and replay. Use it to establish whether the Gateway sent another call. Use the payment ledger to establish whether a second write occurred. If the client loses a reply, look up the operation before any retry.

## Check an approved amount change

Use a separate Development application or test configuration with fresh synthetic state. In this path, your application owns the editable review and sends the approved command through the Gateway.

1. Follow [Configure Human Review input](https://docs.veriproof.app/human-review/human-input-profiles/) to configure the approved amount. Have the application save a $900 draft under a new operation ID, start review, and hold the draft before sending any tool call.
2. Have the reviewer approve $600. The application's continuation [verifies the review response and rechecks current state](https://docs.veriproof.app/human-review/#apply-the-outcome-once). It persists the revised $600 command under the same operation ID.
3. Dispatch the saved command through a Development Gateway route with policy configured to authorize the reviewed $600 call in that context. The original $500 pre-tool rule would escalate $600 again. Confirm one $600 payment and its receipt. For a replay check, use the same saved $600 command, operation ID, and `Idempotency-Key`. Confirm the payment count stays at one.

If the application cannot apply a reviewed amount, record that case as a gap and retain the original-amount results.

## Save the evidence

1. Record the Gateway version, client version, active policy revision, and test operation IDs in the [customer-service pilot worksheet](https://veriproof.app/evaluation-worksheet/#customer-service-pilot).
2. Export the scoped records and follow [Verify exported evidence](https://docs.veriproof.app/guides/blockchain-verification/) with a trusted public key obtained from your deployment operator.
3. Compare the exported decisions and reported outcome with the provider ledger. Record the policy decision, review decision, export verification result, and provider reference or zero-payment result. Keep test secrets out of the worksheet.

The local workshop and its signed fixture demonstrate the cases. Use the connected run to qualify your Development configuration.
