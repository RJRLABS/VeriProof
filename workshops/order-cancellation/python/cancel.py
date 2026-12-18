import asyncio
import os
import sys

from veriproof_sdk import Veriproof
from veriproof_sdk.testing import TestPolicyDecision, VeriproofTestHarness


async def cancel(vp):
    order = {"order_id": "A17", "refund_amount": 120}
    calls = 0

    async def cancel_order(call):
        nonlocal calls
        calls += 1
        return {"cancelled": call.input["order_id"], "refund": call.input["refund_amount"]}

    result = await vp.govern(
        "order.cancel", order, cancel_order,
        facts={"refund_amount": order["refund_amount"]},
    )
    print("Session:", result.session_id)
    print(f"{result.status.value} | calls: {calls} | execution: {result.execution} | receipt: {result.value}")
    return result.status.value, calls


async def main():
    if sys.argv[1:] == ["--live"]:
        vp = Veriproof.from_env(
            allow_loopback_http=os.getenv("VERIPROOF_ALLOW_LOOPBACK_HTTP") == "true"
        )
        try:
            await cancel(vp)
        finally:
            await vp.shutdown()
        return

    for decision, expected, calls in [
        ("allow", "completed", 1),
        ("cap", "transformed", 1),
        ("deny", "blocked", 0),
        ("escalate", "review_required", 0),
        ("withhold", "blocked", 1),
    ]:
        async with VeriproofTestHarness() as local:
            if decision == "escalate":
                local.review_required()
            elif decision == "cap":
                capped = {"order_id": "A17", "refund_amount": 90}
                local.respond_with(TestPolicyDecision.transform({"input": capped}))
            elif decision == "withhold":
                local.respond_with(TestPolicyDecision.allow(), TestPolicyDecision.deny())
            else:
                local.respond_with(TestPolicyDecision(decision))
            result = await cancel(local.veriproof)
            assert result == (expected, calls), result


if __name__ == "__main__":
    asyncio.run(main())
