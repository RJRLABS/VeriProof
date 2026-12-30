use serde_json::json;
use veriproof_sdk::{GovernOptions, Veriproof};

#[tokio::main(flavor = "current_thread")]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let vp = Veriproof::from_env()?;
    let order = json!({"order_id": "TEST-40", "amount": 40});
    let options = GovernOptions {
        facts: [("refund_amount".into(), order["amount"].clone())].into(), // US dollars
        ..Default::default()
    };
    let result = vp.govern("refund.issue", order, |call| async move {
        call.throw_if_stopped()?;
        // Only this callback simulates the payment. No money moves.
        Ok(json!({"refund_id": format!("SIM-{}", call.input["order_id"].as_str().unwrap_or_default())}))
    }, options).await;
    vp.shutdown().await?;
    println!("Status: {}", format!("{:?}", result.status).to_lowercase());
    println!("Session ID: {}", result.session_id);
    Ok(())
}
