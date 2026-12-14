# Evaluate Copilot Studio in your sandbox

Run the [local workshop](../workshops/copilot-studio/README.md) first. Use this checklist when you can test with an authorized VeriProof account and a Power Platform sandbox that uses fictional records. Ask the Administrator which application, users, and tools are in scope.

## Start with a user-scoped connection

1. [Connect Copilot Studio](https://docs.veriproof.app/agent-integrations/copilot-studio/) to VeriProof over MCP. Sign in as the test user and enable only the tools the agent needs.
2. Ask the agent, “What is my VeriProof role, and which applications can I access?” In the Copilot Studio test chat, inspect the tool activity for `get_my_context`. Confirm the response matches the signed-in user’s default role and application scope in VeriProof.
3. Enable the applicable read tools from the [MCP tool catalog](https://docs.veriproof.app/agent-integrations/mcp-tool-catalog/). Ask for the policy result in a known synthetic session with `get_session`. With a role permitted to read protected evidence, use `get_session_evidence` for that session. Inspect the tool activity to confirm the actual call, input, and result, then compare the response with the same record in the portal.
4. With an application-scoped test user, use `get_application_access_scope` with the ID of a second sandbox application outside the user’s assignment. Confirm the result reports it out of scope. Ask `get_session` for a known synthetic session from that application and verify in tool activity that the call returns no protected session data.
5. If you are testing a policy assistant, follow [the policy drafting guide](https://docs.veriproof.app/agent-integrations/copilot-studio-policy-drafting/). Ask the authorized policy author to test examples, save a draft, and open the returned review link. Confirm the draft is saved and the active rule version stays the same.

## Check a protected write

Use [the protected action guide](https://docs.veriproof.app/agent-integrations/copilot-studio-protected-actions/) to put the policy check in the service that owns the record. Ask your designated VeriProof contact for the signed reference bundle and the approved channel for obtaining its release certificate. Obtain sandbox credentials separately through your organization’s approved access process. Verify the signature, then [follow the deployment procedure](https://docs.veriproof.app/agent-integrations/copilot-studio-deployment/). Import the connector solution first and bind the dependent agent solution to the intended user connection.

Record the current package and policy version, tested application, synthetic record reference, and observed results. Use separate test records for stopped and allowed requests.

| Test | What to check |
| --- | --- |
| Deny | The agent shows the reason. The record stays unchanged and the evidence shows the policy decision. |
| Allow | The application records the permitted change once. Match its receipt to the evidence link. |
| Escalate, if configured | The record stays unchanged while review is pending. After the assigned reviewer acts, check the review decision and the application’s outcome separately. |
| Repeat the allowed request | Use the same operation identity and payload. Check that the application has one write and reconcile the receipt. |

Keep the record references and evidence in your approved test location. Use a trusted key from your deployment operator to [verify exported evidence](https://docs.veriproof.app/guides/blockchain-verification/). Compare that result with the actual record history.

## Troubleshoot

| Observation | Check |
| --- | --- |
| The agent cannot find a known record | Compare its signed-in user, organization, and application scope with the VeriProof portal. |
| A fictional request has no review entry | Check for an Escalate result and verify the application and reviewer assignment. A pending business request can exist before policy calls for review. |
| The write cannot be confirmed | Look up the operation in the system that owns the record. Reconcile its status before sending any repeat. |
| The package import or connection fails | Follow the [installation and connection recovery steps](https://docs.veriproof.app/agent-integrations/copilot-studio-operations/). |

After testing, remove only the sample records and connections your team created for the exercise. Preserve the records required for your test report. For package removal, follow the [documented removal order](https://docs.veriproof.app/agent-integrations/copilot-studio-operations/#remove-the-package).
