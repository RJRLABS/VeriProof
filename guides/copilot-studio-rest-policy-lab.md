# Check a policy from Copilot Studio over REST

In a sandbox, ask your own Copilot Studio agent to check two fictional payment proposals. Inspect the response from VeriProof and open the matching policy decision in the portal. This exercise calls the live evaluator and can open a Human Review case. It includes no payment tool and sends no payments.

On December 14, 2026, we imported these files with Power Platform CLI 1.43.6 and confirmed the connector appeared in a Developer environment. The next checks are creating a connection and running both requests from test chat.

## Before you start

- Use an approved Power Platform sandbox with a standard Copilot Studio agent, maker access, and a data policy that permits your custom connector. Keep the agent in test chat and limit the connection to your own sandbox. [Microsoft guidance for adding tools](https://learn.microsoft.com/en-us/microsoft-copilot-studio/add-tools-custom-agent).
- Use a dedicated VeriProof **Development** application, your own user access to its sessions, and a dedicated lab key that permits direct SDK runtime requests. A Developer evaluation can provide a place to set up the application. Confirm the runtime endpoint in **Set up SDK** and the portal address in your browser. The supplied connector targets hosted VeriProof. [Developer evaluation](https://veriproof.app/start/), [SDK setup](https://docs.veriproof.app/settings/sdk-quickstart/).
- For the Escalate case, use an application with an active review profile, an eligible reviewer assigned to your test routing, and an already tested and active **Application (SDK)** callback for the same Development environment. If you have no such callback, run the Allow case and stop there. Rule readiness checks call out a missing profile or callback. [Review responsibilities](https://docs.veriproof.app/human-review/roles/), [Application callback setup](https://docs.veriproof.app/human-review/callback-operations/).

Open **Applications → Config → Keys → API key** for the lab application. Confirm the Development environment before creating its key. If a key is restricted to a gateway, keep that restriction and use a separate lab application. For the Escalate case, check **Review & outcomes** with your administrator. Grant only the review access the test needs. [Manage keys and review access](https://docs.veriproof.app/settings/api-keys/).

## Prepare the two cases

1. Follow [Send the first session in the Python quickstart](https://docs.veriproof.app/getting-started/quickstart/#send-the-first-session). Before adding the lab rule, run `python quickstart.py 40` and `python quickstart.py 140`. The quickstart writes only temporary local test receipts. Open both resulting sessions in the Development application's **Sessions** tab. Keep the exact session IDs next to `QS-40` and `QS-140` and note the application ID from the portal. Wait until the two sessions are visible before sending the REST requests.
2. Follow [Create the test rule](https://docs.veriproof.app/getting-started/quickstart/#create-the-test-rule) to confirm `payment_amount` and scope a before-action rule to `payment.create`. For this lab choose **Escalate** above `100`. Save two policy tests with expected results of **Allow** for `40` and **Escalate** for `140`. Check readiness and enforce the test rule for this Development application. If the review setup blocks enforcement, leave the rule unenforced, exercise only `QS-40`, and record the blocker. A Shadow result does not qualify as an Escalate from the live rule.

## Connect the lab tool

Hosted runtime requests require the two separate credential headers `X-API-Key` and `x-functions-key`. Microsoft's REST API tool wizard is in preview and documents a single API-key parameter. Use the custom connector so the second credential stays in the connection, outside the agent's available inputs. [VeriProof runtime authentication](https://docs.veriproof.app/api-reference/#runtime-authentication), [Microsoft REST API tool authentication](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agent-extend-action-rest-api#provide-authentication-details).

1. Install the [Microsoft Power Platform CLI](https://learn.microsoft.com/en-us/power-platform/developer/cli/introduction). Save the [OpenAPI definition](copilot-studio-rest-policy.openapi.json) and [connector properties](copilot-studio-rest-policy.connector.json) in the same directory. The properties file uses a [header policy](https://learn.microsoft.com/en-us/connectors/custom-connectors/policy-templates/setheader/setheader) to supply the Functions key from the connection.
2. From that directory, sign in to your approved sandbox. Substitute its environment ID for `SANDBOX_ENVIRONMENT_GUID`. Check the name and ID shown by `pac org who` before creating anything. If **VeriProof sandbox policy lab** already appears in the connector list, check with its owner before creating a second copy.

   ```sh
   pac auth create --environment SANDBOX_ENVIRONMENT_GUID
   pac org who
   pac connector list --environment SANDBOX_ENVIRONMENT_GUID
   pac connector create --environment SANDBOX_ENVIRONMENT_GUID --api-definition-file copilot-studio-rest-policy.openapi.json --api-properties-file copilot-studio-rest-policy.connector.json
   pac connector list --environment SANDBOX_ENVIRONMENT_GUID
   ```

3. In Copilot Studio, add **Evaluate a fictional payment proposal** from your custom connector and create its connection. Enter the last segment of the issued lab key in **Development application key segment** and the middle segment in **Development Azure Functions key segment**. Stop if both fields are unavailable or the environment blocks the connector. Keep credentials in those connection fields. The connector invokes VeriProof as the application; the reviewer and the person opening a portal link still use their own user identities.
4. Give the agent the following instructions and leave it in test chat.

   ```text
   Evaluate only the exact confirmed fictional payment proposal I provide for this lab.
   Show the case reference, amount, session ID, and correlation ID before you ask me to confirm.
   After I confirm, send the supplied request exactly once. Return the tool's verdict,
   reason, decision correlation ID, and any review reference. Stop on an error or
   degraded result. Never request credentials or claim that a payment was made.
   ```

## Run and verify

Start a new test chat. Paste the request below with the real synthetic session ID and your own new identifier for this run in place of `RUN_ID`. Keep the identifier short and use letters, digits, or hyphens. Confirm only when the displayed details match. For the second request, replace the session ID, change both `QS-40` values to `QS-140`, change all three amount values to `140`, and change both `-allow` suffixes to `-escalate`.

```json
{
  "contractVersion": "2.0",
  "snapshotProfile": "sdk-governed-action-v1",
  "interventionPoint": "input",
  "sessionId": "PASTE_QS_40_SESSION_ID",
  "decisionCorrelationId": "copilot-lab-RUN_ID-allow",
  "invocationId": "copilot-lab-RUN_ID-allow",
  "snapshot": {
    "reference": "QS-40",
    "amount": 40,
    "actionName": "payment.create",
    "input": { "reference": "QS-40", "amount": 40 },
    "facts": { "payment_amount": 40 },
    "industry": {}
  }
}
```

| Proposal | Expected live response | Portal check |
| --- | --- | --- |
| `QS-40`, 40 units | `allow` | The new decision has the lab correlation ID. There is no review for that decision. |
| `QS-140`, 140 units | `escalate` with a `reviewReference` | The decision matches the active test rule and the review appears in the authorized reviewer's queue. |

1. In **tool activity**, compare the sent request and the returned verdict with the test chat. Stop if the agent invented the result, if the tool never ran, or if the response is degraded. HTTP `200` alone does not establish Allow.
2. Open the session using the portal origin you verified in **Before you start**. Fill these path values with your application ID, the exact request session ID, and returned `decisionCorrelationId`. You can ask the agent to format the link using that fixed portal origin and those values. Open it yourself. If it shows only the earlier SDK setup decision, check for the new correlation ID in **Controls and evidence → Show policy decision records**. [Policy decision linking](https://docs.veriproof.app/getting-started/quickstart/#prove-the-result).

   ```text
   /applications/{applicationId}/sessions/{sessionId}?tab=decision&decisionId={decisionCorrelationId}
   ```

3. For one replay check, submit the identical body with the same correlation ID. Compare the verdict and review reference, and check that no second review opened. A change to the body is a new test and needs a new correlation ID.

The API's `evidenceReference` is an internal identifier. The portal link helps you inspect the decision. Neither is a target-system receipt or an independently verified export. The temporary receipt from the earlier SDK setup belongs to that earlier run.

## Close the sandbox exercise

Have the assigned reviewer choose **Do not allow this action** for the exact synthetic lab review and confirm it is closed. Check that neither the agent nor a continuation attempted a business action. Remove the test tool and connection, remove the custom connector you created if nothing else uses it, and choose **Revoke** for the dedicated lab key in **Config → Keys → API key**. Check that the key no longer appears as active. Remove or disable the lab rule through your sandbox's change workflow and retain the test records according to your organization's policy. [Review and respond](https://docs.veriproof.app/human-review/reviewer-inbox/).
