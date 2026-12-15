# Copilot Studio workshop starter

Replay the three fictional prior authorization proposals from Explore through Deny, Escalate, and Allow. The offline run follows the approval branch for the escalated request. Then build a Copilot Studio agent in your own sandbox and check what its signed-in user can access.

## Run the offline exercise

Install Node.js 22 or later. Open a terminal in this folder and run:

```sh
node exercise.mjs
node --test exercise.test.mjs
```

The exercise runs from local files with an in-memory application record and simulated policy checks. It uses no accounts, network services, or package installs. The sample rules teach a software workflow. They provide no guidance for real care requests.

1. Read the [practice prompts](practice-prompts.md) before you run the script. Predict which proposal creates a review.
2. Compare the opening counts. Three requests await a determination. The review queue starts empty because the rules haven't routed any proposal to a person.
3. Check the output for each proposal. Look for a rule result, a reviewer decision if required, and a receipt from the application. The default run records two writes, including the one that happens after the application resumes.
4. Open [cases.json](cases.json). Change `specialtyMatches` to `true` for `PA-2086`, then run `node exercise.mjs PA-2086`. Compare Allow with the original Escalate. The exercise accepts `approve` and `deny` as proposals. Set `proposedDecision` to the unsupported value `pend` and rerun the case. Check that it returns Deny and records zero writes. Restore the file to replay the original story.

Every invocation starts with fresh records from `cases.json`. Tests use their own cases and stay runnable while you edit. If Node can't find the script, check that your terminal is in the extracted folder. The console output is a teaching trace. Use the connected and managed-package paths below to inspect real tool runs or collect qualification evidence.

To run the REST policy lab, use the full repository download. Its `guides/` folder contains the connector definition, connection settings, and request helper. You can also run this offline exercise from `workshops/copilot-studio/` in that download.

## Replay the protocol locally

Run these commands from the workshop folder. The mock opens on the loopback interface for the duration of each replay and uses no account or external service.

```sh
node protocol.mjs
node protocol.mjs --decline
```

Follow the first run from an MCP tool call to HTTP `409 mcp_review_required`. The script checks that the tool hasn't run while the request waits. After the mock supplies an approval, the client checks `review_approved` and sends an empty POST to resume the original call. Look for HTTP 200, the MCP result, and one tool call. The decline run stops at `not_authorized` with zero tool calls.

[protocol-fixtures.json](protocol-fixtures.json) contains two separate examples. The field names come from the current VeriProof contracts, and the values are fictional. The files contain no captured traffic or usable credentials.

| Example | What to inspect |
| --- | --- |
| Managed record-update connector | Compare the `/card` read with the `/submit` request. The adapter keeps the record version in its server-side card state. The connector response lists the business result, and the target's receipt and version belong to the action-owning service. The evidence link is a placeholder. |
| Gateway-mediated MCP tool call | Follow `statusUrl` and `resumeUrl` from the HTTP 409 response. This is the Gateway continuation contract for callers of protected MCP tools. The direct Copilot Studio MCP connection below uses a separate path. |

The mock implements only the HTTP steps shown here. In an application, retain the original idempotency key with the workflow, use the same application authentication on same-origin status and resume URLs, and poll with backoff. A resume can return another review handle if the result itself needs review. [Gateway review handling](https://docs.veriproof.app/customer-portal/gateway-mcp/#handle-an-mcp-tool-review)

## Build a read-only agent in your sandbox

Use an approved Power Platform sandbox, a deployed VeriProof sandbox with a synthetic application, and your own VeriProof account with access to that application. Ask your administrator to confirm Copilot Studio access, capacity, and the environment's data policy before adding the tool.

1. In VeriProof, open **More tools → Agent tools → Connect**. Copy **MCP server URL** when the connection shows **Ready to connect**.
2. Create an agent with the standard harness in Copilot Studio and turn on generative orchestration. Under **Tools**, use **Add a tool → New tool → Model Context Protocol**. Enter your approved Streamable HTTP server URL and select **OAuth 2.0** with **Dynamic discovery**. [Microsoft MCP prerequisites](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agent-extend-action-mcp)
3. Create or select your own signed-in connection and add it to the agent. Enable `get_my_context` for this exercise. Use the [evidence assistant instructions](agent-instructions.md#evidence-assistant) as a starting point.
4. In the test chat, ask for your VeriProof role and accessible applications. Inspect the tool activity and compare the returned scope with your default role in VeriProof. Use a new test chat after changing tools or connections.

If the tool fails to connect, check the Power Platform data policy and reconnect with your sandbox account. If an application is missing, compare the connected account, default role, and application grant with the portal. When finished, remove the practice tool and any test-only connection you created for it, or remove the unpublished practice agent. [VeriProof connection guide](https://docs.veriproof.app/agent-integrations/copilot-studio) · [Microsoft MCP setup](https://learn.microsoft.com/en-us/microsoft-copilot-studio/mcp-add-existing-server-to-agent)

### Try a draft-only policy assistant

Use a separate agent and an authorized policy author account with access to the sandbox application. Follow the [sandbox draft exercise](https://github.com/RJRLABS/VeriProof/blob/v1.1.4/guides/copilot-studio-sandbox.md#test-a-policy-in-your-own-agent) for the tool list and three test cases. Paste the [policy drafting instructions](agent-instructions.md#policy-drafting-assistant) and compare the tool results with the expected outcomes. Confirm a save only when you're ready to open the draft in **Policy workspace**. Leave approval and activation in that workspace.

## Verify a protected write in an approved sandbox

The healthcare demonstration uses a dedicated custom connector. To build your own protected write, use the separate, industry-neutral managed record-update solutions. Direct MCP serves authorized VeriProof queries and policy drafting. The service that owns a business record checks authority and policy at the write boundary, submits the permitted change once, and retains the target receipt.

1. Obtain the signed release bundle and verify it with the release verifier and an independently trusted certificate from an approved VeriProof channel. Run the package prerequisite checks and resolve blocking results. Have your Administrator confirm any item the prerequisite checker could not verify.
2. Deploy the adapter routes under `/api/governed-actions/record_update/` with the API that owns the write. Import the connector solution first, create the connection as your intended signed-in user, then import the agent solution and bind its connection reference. Check both flows and remove any other agent tool that can perform the same write. Use **End user credentials** on the protected tools. On the submit tool, set **Ask the end user before running** to **Yes**, choose **Send specific response**, and fill in **Message to display**. For example, enter “Apply the displayed change to this record?” Save the tool. [Microsoft tool settings](https://learn.microsoft.com/en-us/microsoft-copilot-studio/advanced-plugin-actions)
3. Record the deployment in **Agent tools → Agent portfolio**. Use synthetic records in the matching environment and test one Deny and one Allow. Compare each rule result and evidence link with the target record. With Deny, the target stays unchanged. With Allow, check the target's receipt. Confirm the same card twice without requesting a new card and verify that only one target write occurred.
4. Use the package's installation-state checker if sign-in or import fails. After testing, follow the package cleanup procedure for your test records and retain the evidence needed for qualification.

[VeriProof protected actions guide](https://docs.veriproof.app/agent-integrations/copilot-studio-protected-actions) · [VeriProof deployment and qualification guide](https://docs.veriproof.app/agent-integrations/copilot-studio-deployment) · [Microsoft custom connector solution guidance](https://learn.microsoft.com/en-us/connectors/custom-connectors/customconnectorssolutions)

## Files

| File | Use |
| --- | --- |
| [cases.json](cases.json) | Three synthetic requests, their proposed decisions, and the facts the practice rules check. |
| [exercise.mjs](exercise.mjs) | Runs the practice rules, reviewer handoff, and application writes. |
| [exercise.test.mjs](exercise.test.mjs) | Checks the simulated stop, review, rejection, allowed write, stale input, and repeat. |
| [protocol-fixtures.json](protocol-fixtures.json) | Synthetic connector and Gateway protocol payloads. |
| [protocol.mjs](protocol.mjs) | Runs the Gateway review replay over loopback HTTP. |
| [agent-instructions.md](agent-instructions.md) | Editable instructions for your three sandbox agent tasks. |
| [practice-prompts.md](practice-prompts.md) | Prompts with expected results for the offline rehearsal and connected sandbox. |
| [LICENSE](LICENSE) | MIT license for the workshop files. |
