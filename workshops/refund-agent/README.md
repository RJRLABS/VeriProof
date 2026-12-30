# Connect a refund agent

Send a fictional $40 refund to a VeriProof Development application and find the session that records the check. Each example calls `refund.issue` with `refund_amount` in US dollars. The payment function returns a simulated receipt. No money moves.

## Prepare one example

Choose a folder below and open a new terminal in it. Use the project files in that folder, including hidden configuration files. The examples use VeriProof Core 1.2.1.

| Folder | Requirements | Install | Run |
| --- | --- | --- | --- |
| [python](python/refund_agent.py) | Python 3.11–3.13 and pip | Use the commands below | `python refund_agent.py` |
| [typescript](typescript/refund_agent.ts) | Node.js 22.18 or newer and npm | `npm ci --ignore-scripts` | `npm start` |
| [dotnet](dotnet/Program.cs) | .NET 10 SDK | `dotnet build` | `dotnet run --no-build` |
| [java](java/src/main/java/RefundAgent.java) | JDK 21 and Maven 3.9 | `mvn compile` | `mvn exec:java` |
| [go](go/main.go) | Go 1.26.11 or newer | Set the proxy below, then run `go mod download` | `go run .` |
| [rust](rust/src/main.rs) | Rust 1.96 or newer, Cargo and a native linker | `cargo build --locked` | `cargo run --locked` |

### Python

Create a virtual environment with `python3 -m venv .venv` and activate it with `source .venv/bin/activate`. In Windows PowerShell, use `py -3.12 -m venv .venv` and replace `python` in each command with `.\.venv\Scripts\python.exe`.

```sh
python -m pip download --no-deps --only-binary=:all: --index-url https://gitlab.com/api/v4/projects/84586136/packages/pypi/simple veriproof-sdk==1.2.1
python -m pip install ./veriproof_sdk-1.2.1-py3-none-any.whl
```

### Go

Set these variables for this terminal only. In PowerShell, replace `export ` with `$env:`.

```sh
export GOPROXY='https://gitlab.com/api/v4/projects/84586136/packages/generic/veriproof-go-module-proxy/1.2.1/proxy,https://proxy.golang.org'
export GONOSUMDB='veriproof.app/*'
```

## Connect and check the result

1. In **Applications**, select a dedicated Development application with no active refund restrictions. Under **Setup → Steps**, choose **Your own code** and your language.
2. Select **Create key here → Create key**. Save the key in your secret manager and inject it as `VERIPROOF_API_KEY` in this terminal. Keep credentials out of source files and shell history.
3. The default endpoint is `https://ingest.veriproof.app`. If Setup specifies another address, set `VERIPROOF_ENDPOINT` to that deployment’s HTTPS ingest address. Confirm the address before running the program.
4. Run the command for your language. Expect `Status: completed` and `Session ID:` followed by a unique identifier. In **Sessions**, search for that ID in the same application. If the ID is missing, check the application that owns the key and the date filter. If the action stopped, check which rule applied.
5. Close the terminal and revoke any temporary key under **Config → Keys → API key**.

The [connection lesson](https://learn.veriproof.app/learn/developer/connect) includes a guided setup and practice exercise.
