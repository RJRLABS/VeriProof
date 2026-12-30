"""Send one simulated refund to a VeriProof Development application."""
import asyncio
from veriproof_sdk import Veriproof


async def send_refund(call):
    call.throw_if_stopped()
    # Only this callback simulates the payment. No money moves.
    return {"refund_id": f"SIM-{call.input['order_id']}"}


async def main():
    vp = Veriproof.from_env()
    try:
        order = {"order_id": "TEST-40", "amount": 40}
        result = await vp.govern(
            "refund.issue", order, send_refund,
            facts={"refund_amount": order["amount"]},  # US dollars
        )
        print("Status:", result.status.value)
        print("Session ID:", result.session_id)
        if not result.completed:
            print("Reason:", result.reason_code, result.message)
    finally:
        await vp.shutdown()


if __name__ == "__main__":
    asyncio.run(main())
