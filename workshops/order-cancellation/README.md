# Cancel an order with VeriProof

A shopper cancels order A17 before it ships. Your agent requests a $120 refund. A rule caps the refund at $90. Which amount reaches your order service?

Run the example in your language. The SDK checks the action before it calls your function and checks the result before returning it. Your function creates a fictional receipt. It never contacts a store or moves money.

## Choose a language

Download the repository with **Code → Download ZIP**, or clone it. Open the language folder under `workshops/order-cancellation`. Use **Tools and SDKs** in the VeriProof portal to set up package access for Core 1.2.1. Each guide below covers installation. Once you have Core and its dependencies, the five cases run locally without an application key.

| Language and setup guide | File to edit | Run from its language folder |
| --- | --- | --- |
| [Python 3.11–3.13](https://docs.veriproof.app/sdk/python/core/) | [python/cancel.py](python/cancel.py) | In your Python environment with Core installed, run `python cancel.py` |
| [TypeScript, Node.js 22.18+](https://docs.veriproof.app/sdk/typescript/core/) | [typescript/cancel.ts](typescript/cancel.ts) | Run `npm install`, then `npm start` |
| [C# with .NET 10](https://docs.veriproof.app/sdk/dotnet/core/) | [dotnet/Program.cs](dotnet/Program.cs) | `dotnet run` |
| [Java 21 with Maven](https://docs.veriproof.app/sdk/java/) | [Cancel.java](java/src/main/java/Cancel.java) | `mvn compile exec:java` |
| [Go 1.26.11+](https://docs.veriproof.app/sdk/go/) | [go/main.go](go/main.go) | Run `go mod tidy`, then `go run .` |
| [Rust 1.96+ with Cargo](https://docs.veriproof.app/sdk/rust/) | [main.rs](rust/src/main.rs) | `cargo run` |

If the package manager can’t find Core, check the registry settings in **Tools and SDKs**. You can also [practice in the Developer path](https://learn.veriproof.app/learn/developer).

## Read the five results

Each case starts with a fresh order. The SDK’s test harness supplies the decisions. Look for the call count and receipt. Status names vary slightly by language.

| Decision | Status | Calls | What happened |
| --- | --- | ---: | --- |
| Allow | completed | 1 | The receipt shows $120. |
| Transform input | transformed | 1 | The function received $90. |
| Deny input | blocked | 0 | The order stayed open. |
| Escalate | review_required | 0 | The request waits for a decision. |
| Deny output | blocked | 1 | The function ran, but the SDK withheld the receipt. |

Change the cap from `90` to `75` and run again. Only the second receipt should change. Follow the amount from the input your function receives to the receipt it returns.

Compare the two blocked cases. With `not_started`, the function never ran. With `result_withheld`, check the original order before you retry. A second call could issue a second refund.

## Try your own test application

Use a test app that checks `order.cancel` and accepts the numeric field `refund_amount` in dollars. Set `VERIPROOF_API_KEY` through your local secret manager. If the portal lists a custom ingest address, set `VERIPROOF_ENDPOINT` too. Keep credentials out of source files and command arguments.

For a development server on your computer, set `VERIPROOF_ENDPOINT` to its local ingest URL. If it uses HTTP, also set `VERIPROOF_ALLOW_LOOPBACK_HTTP=true` for this terminal session. Use HTTPS for remote servers.

Run **one** command from the same folder. This sends one fictional request to your app and can create a session in your tenant. Your app’s rules replace the five local decisions.

| Language | Connected run |
| --- | --- |
| Python | `python cancel.py --live` |
| TypeScript | `npm start -- --live` |
| C# | `dotnet run -- --live` |
| Java | `mvn compile exec:java "-Dexec.args=--live"` |
| Go | `go run . --live` |
| Rust | `cargo run -- --live` |

In **Sessions**, look up the printed session ID. Compare the rule decision with the call count. Local session IDs stay on your machine. If you see `review_context_required`, the rule needs review settings before it can open a request.

## Continue in Learn

Follow the [Developer path](https://learn.veriproof.app/learn/developer) to [save a pending review](https://learn.veriproof.app/learn/developer/save-checkpoint) and [resume the right cancellation](https://learn.veriproof.app/learn/developer/verify-response). To experiment with an approved change and a repeated delivery, run the [refund workshop](../refund-approval/README.md).
