# Evaluate Copilot Studio in your sandbox

Use your organization's Copilot Studio license and a Power Platform sandbox where you can add tools to an agent.

You'll test a VeriProof rule with three requests. One passes, one lands on the rule boundary, and one has a missing value. To practice offline first, run the [local workshop](../workshops/copilot-studio/README.md) or [replay the protocol locally](../workshops/copilot-studio/README.md#replay-the-protocol-locally).

## Before you begin

- Before connecting a VeriProof account or configuring credentials, save and reopen a blank standard Copilot Studio agent. In the saved draft, select **Tools → Add a tool** and check that the tool picker opens. If you see **Upgrade your license to start using tools**, pause setup even if the draft saved. Ask your Microsoft administrator to check your Copilot Studio license and maker permissions, then try opening the tool picker again.
- Use a VeriProof organization and a Development application. If you need an organization, [start the free 60-day Developer evaluation](https://veriproof.app/start). The signup account already holds Developer and Governance Engineer. In the portal, select **Work as > Developer**, create a Development application, and copy its application ID. Use the Governance Engineer role for policy authoring and check that it is the connection's default role.
- Use a Copilot Studio sandbox in which you can create an agent, add an MCP tool with user authentication, and open the test chat. Enable generative orchestration for MCP tool selection. Use fictional records and confirm the allowed application, users, and tools with your Administrator.

## Test a policy in your own agent

Plan about 30 minutes after account setup. Allow about 15 minutes to connect and check access, then 15 minutes to test the draft.

Enable these tools for the draft exercise.

| Tool | Use |
| --- | --- |
| `get_my_context` | Check your default role and access to the application. |
| `get_policy_authoring_context` | Discover the available contexts and read confirmed facts for the selected context. |
| `compose_policy_rule_draft` | Prepare a draft and test cases using those facts. |
| `test_rule_draft` | Rerun the exact cases and inspect each result. |

Enable `save_rule_draft` only if you plan to save the tested draft after confirming it.

1. Create a dedicated policy assistant. Paste the **Policy drafting assistant** block from the [editable instructions](../workshops/copilot-studio/agent-instructions.md#policy-drafting-assistant), then [connect the VeriProof MCP server](https://docs.veriproof.app/agent-integrations/copilot-studio/). Enable the tools listed above and use `get_my_context` to check the connected user and application scope.
2. In the test chat, give the agent your Development application ID and ask it to discover the policy contexts. Select **Recorded application activity**. Confirm that the returned facts include **Number of recorded application steps** (`input.session.step_count`).
3. Give the agent the prompt below. This example uses a platform-supplied field, so it needs no application-specific mapping.

   > For VeriProof application [APPLICATION ID], draft Workshop step limit in Recorded application activity. Allow only when the confirmed recorded step count is less than 10. Use “The step count must be present and below 10.” as the denial message. Test 9 steps (allow), 10 steps (deny), and an omitted step count (deny). Rerun the same three cases with test_rule_draft and report each actual result. Leave it unsaved.

4. Open tool activity in the test chat. Inspect the response to `test_rule_draft` and compare each result with the table. Check the inputs too. For the missing case, the field should be omitted.

   | Recorded steps | Expected result |
   | --- | --- |
   | 9 | Allow |
   | 10 | Deny |
   | Missing | Deny |

5. To keep the draft, explicitly confirm the save. Open the returned portal link and check the application and saved draft version. These results come from the draft test service. Saving creates a draft for review and leaves the active rules unchanged.

To inspect a **runtime decision with a session record** from Copilot Studio, follow the [REST policy lab](copilot-studio-rest-policy-lab.md). Its request helper builds the sample input. Copilot Studio sends the request to VeriProof and returns the decision. For a confirmed business result, follow the protected-write path below.

## Start with a user-scoped connection

1. [Connect Copilot Studio](https://docs.veriproof.app/agent-integrations/copilot-studio/) to VeriProof over MCP. Sign in as the test user and enable only the tools the agent needs.
2. Ask the agent, “What is my VeriProof role, and which applications can I access?” In the Copilot Studio test chat, inspect the tool activity for `get_my_context`. Confirm the response matches the signed-in user’s default role and application scope in VeriProof.
3. Enable the applicable read tools from the [MCP tool catalog](https://docs.veriproof.app/agent-integrations/mcp-tool-catalog/). Ask for the policy result in a known synthetic session with `get_session`. With a role permitted to read protected evidence, use `get_session_evidence` for that session. Inspect the tool activity to confirm the actual call, input, and result, then compare the response with the same record in the portal.
4. With an application-scoped test user, use `get_application_access_scope` with the ID of a second sandbox application outside the user’s assignment. Confirm the result reports it out of scope. Ask `get_session` for a known synthetic session from that application and verify in tool activity that the call returns no protected session data.
5. If you are testing a policy assistant, follow [the policy drafting guide](https://docs.veriproof.app/agent-integrations/copilot-studio-policy-drafting/). Ask the authorized policy author to test examples, save a draft, and open the returned review link. Confirm the draft is saved and the active rule version stays the same.

## Check a protected write

Plan a setup session with your administrator and developer. Reserve 30 minutes to verify the prepared cases.

To request the signed Copilot Studio reference package, open **Help → Support requests → Request support** in the VeriProof customer portal. If you can't open a support request, use the public contact form. Ask for the managed record-update example and the separate approved channel for obtaining its release certificate. [Support instructions](https://docs.veriproof.app/customer-portal/support/#ask-for-help) · [Contact VeriProof](https://veriproof.app/contact/#contact-form)

Use [the protected action guide](https://docs.veriproof.app/agent-integrations/copilot-studio-protected-actions/) to put the policy check in the service that owns the record. Obtain sandbox credentials through your organization’s approved access process. Verify the signature, then [follow the deployment procedure](https://docs.veriproof.app/agent-integrations/copilot-studio-deployment/). Import the connector solution first and bind the dependent agent solution to the intended user connection.

In the standard agent, the **Conversation Start** topic sets `Global.VeriproofClientSessionId` to the formula `System.Conversation.Id`. The tool binds `client_session_id` to that global variable. Check that it resolves to the conversation ID before you submit. Use the ID to correlate evidence with the conversation.

In the Submit tool's **Additional details**, set **Ask the end user before running** to **Yes** when available. If **Send specific response** is selected, fill in **Message to display** before saving. For example, enter “Submit this change for a policy check? If allowed, the app will update the record.” If the test returns `InvalidContent`, check that the message is filled in. [Microsoft tool settings](https://learn.microsoft.com/en-us/microsoft-copilot-studio/add-tools-custom-agent)

Record the current package and policy version, tested application, synthetic record reference, and observed results. Use separate test records for stopped and allowed requests.

| Test | What to check |
| --- | --- |
| Deny | The agent shows the reason. The record stays unchanged and the evidence shows the policy decision. |
| Allow | The application records the permitted change once. Match its receipt to the evidence link. |
| Escalate, if configured | The record stays unchanged while review is pending. After the assigned reviewer acts, check the review decision and the application’s outcome separately. |
| Repeat the allowed request | Confirm the same card again. If the channel disables its button, repeat the same Submit call in a connector test with the same user and inputs. Do not call Review again. Check for one write and match its receipt. |

Keep the record references and evidence in your approved test location. Use a trusted key from your deployment operator to [verify exported evidence](https://docs.veriproof.app/guides/blockchain-verification/). Compare that result with the actual record history.

## Troubleshoot

| Observation | Check |
| --- | --- |
| `unknown_policy_fact` | Check the context and use a field key returned for that application. For this exercise, select **Recorded application activity**. |
| `policy_examples_required` | Provide the below-boundary, at-boundary, and missing-field cases. |
| The agent describes a test without showing any tool call | Check generative orchestration, the signed-in connection, and whether the draft tools are enabled. Ask it to run `test_rule_draft` with the cases returned by the compose tool. |
| The agent cannot find a known record | Compare its signed-in user, organization, and application scope with the VeriProof portal. |
| A fictional request has no review entry | Check for an Escalate result and verify the application and reviewer assignment. A pending business request can exist before policy calls for review. |
| The write cannot be confirmed | Look up the operation in the system that owns the record. Reconcile its status before sending any repeat. |
| The package import or connection fails | Follow the [installation and connection recovery steps](https://docs.veriproof.app/agent-integrations/copilot-studio-operations/). |

After testing, remove only the sample records and connections your team created for the exercise. Preserve the records required for your test report. For package removal, follow the [documented removal order](https://docs.veriproof.app/agent-integrations/copilot-studio-operations/#remove-the-package).
