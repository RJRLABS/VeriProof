use serde_json::json;
use std::sync::atomic::{AtomicUsize, Ordering};
use veriproof_sdk::{
    GovernOptions, GovernedStatus, TestPolicyDecision, Veriproof, VeriproofTestHarness,
};

async fn cancel(vp: Veriproof) -> Result<(GovernedStatus, usize), Box<dyn std::error::Error>> {
    let order = json!({"order_id": "A17", "refund_amount": 120});
    let options = GovernOptions {
        facts: [("refund_amount".into(), order["refund_amount"].clone())].into(),
        ..Default::default()
    };
    let calls = std::sync::Arc::new(AtomicUsize::new(0));
    let counter = calls.clone();
    let result = vp.govern("order.cancel", order, move |call| async move {
        call.throw_if_stopped()?;
        counter.fetch_add(1, Ordering::Relaxed);
        Ok(json!({"cancelled": call.input["order_id"], "refund": call.input["refund_amount"]}))
    }, options).await;
    vp.shutdown().await?;
    println!("Session: {}", result.session_id);
    let count = calls.load(Ordering::Relaxed);
    println!(
        "{:?} | calls: {count} | execution: {:?} | receipt: {:?}",
        result.status, result.execution, result.value
    );
    Ok((result.status, count))
}

#[tokio::main(flavor = "current_thread")]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    if std::env::args().nth(1).as_deref() == Some("--live") {
        cancel(Veriproof::from_env()?).await?;
        return Ok(());
    }
    let cap =
        TestPolicyDecision::transform(json!({"input":{"order_id":"A17", "refund_amount":90}}));
    for (decision, release, expected, calls) in [
        (
            TestPolicyDecision::allow(),
            TestPolicyDecision::allow(),
            GovernedStatus::Completed,
            1,
        ),
        (
            cap,
            TestPolicyDecision::allow(),
            GovernedStatus::Transformed,
            1,
        ),
        (
            TestPolicyDecision::deny(),
            TestPolicyDecision::allow(),
            GovernedStatus::Blocked,
            0,
        ),
        (
            TestPolicyDecision::review_required(),
            TestPolicyDecision::allow(),
            GovernedStatus::ReviewRequired,
            0,
        ),
        (
            TestPolicyDecision::allow(),
            TestPolicyDecision::deny(),
            GovernedStatus::Blocked,
            1,
        ),
    ] {
        let local = VeriproofTestHarness::new();
        local.respond_with([decision, release]);
        assert_eq!(cancel(local.veriproof()).await?, (expected, calls));
    }
    Ok(())
}
