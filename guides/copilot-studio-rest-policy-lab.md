# Check a policy from Copilot Studio over REST

In a sandbox, ask your own Copilot Studio agent to check two fictional payment proposals. Inspect the response from VeriProof and open the matching policy decision in the portal. This exercise calls the live evaluator and can open a Human Review case. It includes no payment tool and sends no payments.

In our December 14, 2026 test, the connector appeared in Copilot Studio and accepted both credentials in masked fields. Microsoft confirmed the connection. Saving the agent required a current authoring license.

## Get the lab files

Use the full repository download for both the offline workshop and this lab. If you used the Learning Center's starter ZIP, get the full repository for this lab. On the [repository home page](https://github.com/RJRLABS/VeriProof), select **Code → Download ZIP**, or clone the repository. Open a terminal in `guides` to find the connector definition, connection settings, and request helper.

To preview a request offline with Node.js 22 or later, run this command with the fictional session ID shown here.

```sh
node prepare-policy-lab.mjs vps_0123456789abcdef0123456789abcdef
```

This command runs offline and prints the request body only. The output shows case `QS-40` and `payment_amount` set to `40`. Use your own session ID when you run the request in Copilot Studio to obtain a decision.

## Save a blank agent first

Check authoring access before you create a key. A maker can see existing agents and connect a tool even when their license has expired.

1. Open [Copilot Studio](https://copilotstudio.microsoft.com/) with your work or school account. Select the approved Developer or sandbox environment.
2. Choose **Agents → New agent**. If Home shows **Explore what else is possible with agents**, choose **Agent** under **Build with standard orchestration**. Some versions show **Other ways to build** or **Create blank agent**.
3. Name the draft `VeriProof REST policy lab`. Enter “Check fictional payment proposals only” as its instructions and select **Save** or **Create**. Confirm the saved draft reopens from **Agents**. Keep it unpublished.
4. If Studio can’t check your license, select **Try again**. If saving fails, check [Microsoft trial eligibility](https://go.microsoft.com/fwlink/?LinkId=2107702) or ask your Microsoft administrator to confirm an active Copilot Studio authoring license and maker permissions in that environment. Retry saving before you continue.

## Before you start

- Use an approved Power Platform sandbox or Developer environment with a Dataverse database, Copilot Studio maker access, and permission to create custom connectors. Use the same environment in Copilot Studio, the Power Apps maker portal, and Power Platform CLI. Confirm your organization's data policy allows the connector's host. [Microsoft guidance for adding tools](https://learn.microsoft.com/en-us/microsoft-copilot-studio/add-tools-custom-agent).
- Use a dedicated VeriProof **Development** application, your own user access to its sessions, and a dedicated lab key that permits direct SDK runtime requests. A Developer evaluation can provide a place to set up the application. In **Set up SDK**, verify that the runtime origin matches the supplied connector's `https://ingest.veriproof.app`. If it differs, stop before entering a key and confirm the correct connector for your runtime. Note the customer portal origin from your browser for the decision links. [Developer evaluation](https://veriproof.app/start/), [SDK setup](https://docs.veriproof.app/settings/sdk-quickstart/).
- For the Escalate case, use an application with an active review profile, an eligible reviewer assigned to your test routing, and an already tested and active **Application (SDK)** callback for the same Development environment. If you have no such callback, run the Allow case and stop there. Rule readiness checks call out a missing profile or callback. [Review responsibilities](https://docs.veriproof.app/human-review/roles/), [Application callback setup](https://docs.veriproof.app/human-review/callback-operations/).

Open **Applications → Config → Keys → API key** for the lab application. Confirm the Development environment before creating its key. If a key is restricted to a gateway, keep that restriction and use a separate lab application. For the Escalate case, check **Review & outcomes** with your administrator. Grant only the review access the test needs. [Manage keys and review access](https://docs.veriproof.app/settings/api-keys/).

## Choose your first check

**See a live decision.** With just the Development key and access to sessions, you can test the 40-unit proposal on a new application. [Create the 40-unit session](#create-the-sample-sessions), [connect the lab tool](#connect-the-lab-tool), then [run and verify](#run-and-verify) just the first case. An Allow result with “No policy restriction” confirms the request reached VeriProof. It leaves the threshold and review routing untested.

**Test the review rule.** Ask a Governance Engineer to create the rule and a Developer to confirm the field. Have an administrator check **Settings → Human review and escalation → Application setup** for this application and environment. Agree on a reviewer who can close the test. If **Policy → Rules** offers **Open Members** instead of a rule editor, switch to your Governance Engineer role or ask the assigned engineer to [create the review rule](#create-the-review-rule).

### Set up the review case

Skip this section for the 40-unit check alone.

1. In **Application setup**, type the lab application name into **Application**. The first result can be a different application. Check its name and Development environment.
2. Open **Review profiles and routing → New profile**. Name it **Fictional payment review** and confirm the key is `fictional-payment-review`. Keep **Approval** and leave the optional instructions blank. Select **Create draft**, **Check profile**, then **Turn on profile**. Check for **Active**.
3. Open **Setup checks**. If the reviewer needs access, follow **Assign reviewer access**. Find the person by email and choose **Edit access → Edit role applications**. Under **Decision Reviewer**, select **Change applications**, add the lab application and confirm the change. Keep their existing assignments. The page may also show a Compliance Officer suggestion. Use the reviewer’s own role for this lab.
4. Return to **Review profiles and routing**. Check that the eligible reviewer count is at least one. Choose your reviewer under **Named reviewer**, save and check that **Effective path** shows the right person. Verify the signed callback under **Callback and test** before proceeding.

## Create the sample sessions

Follow the [Python quickstart](https://docs.veriproof.app/getting-started/quickstart/#install-the-approved-packages) to install the SDK, set the Development key and save the example as `quickstart.py`. Run `python quickstart.py 40`. If you plan to test review, also run `python quickstart.py 140` before adding the rule. The quickstart writes only temporary local test receipts. Open the resulting sessions in the Development application's **Sessions** tab. Keep each session ID next to its case reference and note the application ID from the portal. Wait until each session is visible before sending the REST requests.

For the 40-unit check alone, go straight to [Connect the lab tool](#connect-the-lab-tool).

## Create the review rule

Follow [Create the test rule](https://docs.veriproof.app/getting-started/quickstart/#create-the-test-rule) to confirm `payment_amount` and scope a before-action rule to `payment.create`. In the quickstart, replace **Deny** with **Escalate** above `100` in both the rule and its test. Confirm that the review goes to your test reviewer. Save two policy tests with expected results of **Allow** for `40` and **Escalate** for `140`. Check readiness and enforce the test rule for this Development application. If the review setup blocks enforcement, leave the rule unenforced, exercise only `QS-40`, and record the blocker. A Shadow result does not qualify as an Escalate from the live rule.

## Connect the lab tool

Hosted runtime requests require the two separate credential headers `X-API-Key` and `x-functions-key`. Microsoft's REST API tool wizard is in preview and documents a single API-key parameter. Use the custom connector so the second credential stays in the connection, outside the agent's available inputs. [VeriProof runtime authentication](https://docs.veriproof.app/api-reference/#runtime-authentication), [Microsoft REST API tool authentication](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agent-extend-action-rest-api#provide-authentication-details).

1. Install the [Microsoft Power Platform CLI](https://learn.microsoft.com/en-us/power-platform/developer/cli/introduction). Save the [OpenAPI definition](copilot-studio-rest-policy.openapi.json) and [connector properties](copilot-studio-rest-policy.connector.json) in the same directory. The properties file uses a [header policy](https://learn.microsoft.com/en-us/connectors/custom-connectors/policy-templates/setheader/setheader) to supply the Functions key from the connection.
2. From that directory, sign in with the same work or school account you use in Copilot Studio and list the Dataverse environments you can access. [Power Platform CLI environment commands](https://learn.microsoft.com/en-us/power-platform/developer/cli/reference/env#pac-env-list).

   ```sh
   pac auth create
   pac env list
   ```

   Copy the **Environment ID** for the approved sandbox. If it is missing from the list, ask your administrator to confirm that the sandbox has Dataverse and that your account has access. Replace `SANDBOX_ENVIRONMENT_GUID` with that ID below. Check the name and ID from `pac env who`. If **VeriProof sandbox policy lab** already appears in the connector list, confirm with its owner which connector to use.

   ```sh
   pac env who --environment SANDBOX_ENVIRONMENT_GUID
   pac connector list --environment SANDBOX_ENVIRONMENT_GUID
   ```

   If this is the intended sandbox and you need a new connector, import it and confirm its name in the list.

   ```sh
   pac connector create --environment SANDBOX_ENVIRONMENT_GUID --api-definition-file copilot-studio-rest-policy.openapi.json --api-properties-file copilot-studio-rest-policy.connector.json
   pac connector list --environment SANDBOX_ENVIRONMENT_GUID
   ```

3. Reopen the saved lab draft. Keep generative orchestration enabled so you can inspect tool activity. Use only the built-in test panel for this draft. [Access the standard experience](https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/switch-experiences), [Create a blank agent](https://learn.microsoft.com/en-us/microsoft-copilot-studio/authoring-first-bot?tabs=webApp).
4. In the draft, select **Tools → Add tools → Connectors**. Some editors show **Add a tool → Connector**. Search for **VeriProof sandbox policy lab** and select **Evaluate a fictional payment proposal**. If it doesn't appear, verify the environment, the connector's sharing permissions, and your organization's data policy. [Add an existing custom connector](https://learn.microsoft.com/en-us/training/modules/take-action-external-systems-connector-rest-api-tools-copilot-studio/3-add-connector-tools).
5. Select **Create new connection** or use the dedicated connection you already created for this lab. The issued key has three parts separated by periods. Enter the third part in **Development application key segment** and the second part in **Development Azure Functions key segment**. Leave out the periods and keep both parts in the masked connection fields. If either field is missing, check the imported connector before entering a key. Select **Create** or **Submit**, as shown, then **Add and configure**. [Configure connector authentication](https://learn.microsoft.com/en-us/training/modules/take-action-external-systems-connector-rest-api-tools-copilot-studio/4-configure-connector-authentication).
6. In the tool's **Details → Additional details**, keep **Credentials to use** set to **End user credentials**. Set **Ask the end user before running** to **Yes**. For **Send specific response**, enter “Send this sample request to VeriProof for a policy check?” in **Message to display**. Save the tool. If you see `InvalidContent` when testing, check that the message is filled in. In this lab, you're both the maker and the tester. The connection invokes VeriProof as the Development application. The assigned reviewer and anyone opening the portal link use their own VeriProof user identities. [Tool settings](https://learn.microsoft.com/en-us/microsoft-copilot-studio/add-tools-custom-agent).
7. In **Overview**, save these instructions for the draft agent.

   ```text
   Evaluate only the exact confirmed fictional payment proposal I provide for this lab.
   Show the case reference, amount, session ID, and correlation ID before you ask me to confirm.
   After I confirm, send the supplied request exactly once. Return the tool's verdict,
   reason, decision correlation ID, and any review reference. Stop on an error or
   degraded result. Never request credentials or claim that a payment was made.
   ```

## Run and verify

Open **Test** to show the **Test your agent** panel. From its menu (`…`), turn on **Show activity map when testing**. If prompted for a connection, use the lab connection. You can check the selected connection under **Manage connections** in the same menu. [Test your agent](https://learn.microsoft.com/en-us/microsoft-copilot-studio/authoring-test-bot), [Review agent activity](https://learn.microsoft.com/en-us/microsoft-copilot-studio/authoring-review-activity).

From the `guides` folder, use [the request helper](prepare-policy-lab.mjs) with Node.js 22 or later. Replace each placeholder with the Session ID from the matching quickstart run.

For just the 40-unit check, this command runs offline and prints the request body only.

```sh
node prepare-policy-lab.mjs QS_40_SESSION_ID
```

For both cases, use the same terminal and hosted Development key (`VERIPROOF_API_KEY`) as the Python quickstart. The helper reads the active approval profile from VeriProof and prints two request bodies without credentials. Keep the original output for replay. Copilot Studio test chat runs each request to obtain the decision.

```sh
node prepare-policy-lab.mjs QS_40_SESSION_ID QS_140_SESSION_ID
```

Select **Start new test session** before each case and paste only that case's request. Confirm only when the case reference, amount, session ID, and correlation ID match. Complete the tool's confirmation if it appears separately.

For a manual 40-unit check, replace the session ID and both copies of `RUN_ID` below. Use the same new identifier in both places. For 140 units, use the complete second request from the helper. Changing the amount alone leaves out the facts the reviewer needs.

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

1. In the activity map, select **Evaluate a fictional payment proposal**. Compare the action node's input with your confirmed request, including the nested `snapshot`. Check that exactly one call ran and that the action node's output contains the expected `verdict`, the matching `decisionCorrelationId`, and `degraded: false`. For Escalate, also check the returned `reviewReference`. If the request differs or the result is missing, degraded, or unexpected, stop and inspect the tool output. If the connector returns an empty `401`, check the Functions key segment in the dedicated connection. [Runtime authentication](https://docs.veriproof.app/api-reference/#runtime-authentication).
2. Open the session using the portal origin you verified in **Before you start**. Fill these path values with your application ID, the exact request session ID, and returned `decisionCorrelationId`. You can ask the agent to format the link using that fixed portal origin and those values. Open it yourself. If it shows only the earlier SDK setup decision, check for the new correlation ID in **Controls and evidence → Show policy decision records**. [Policy decision linking](https://docs.veriproof.app/getting-started/quickstart/#prove-the-result).

   ```text
   /applications/{applicationId}/sessions/{sessionId}?tab=decision&decisionId={decisionCorrelationId}
   ```

3. For one replay check, start a fresh test session and confirm the identical Escalate body, including both identifiers. Compare the verdict and review reference in the tool output, and check that the reviewer sees a single case for that request. If you exercised only Allow, replay that request and check the verdict and matching decision. A change to the body is a new test and needs a new correlation ID.

The API's `evidenceReference` is an internal identifier. The portal link helps you inspect the decision. Neither is a target-system receipt or an independently verified export. The temporary receipt from the earlier SDK setup belongs to that earlier run.

## Close the sandbox exercise

1. If the lab opened a review, have the assigned reviewer choose **Do not allow this action** for the case whose reference matches the tool output. Confirm the case is closed and check the session for any attempted business action or continuation. [Review and respond](https://docs.veriproof.app/human-review/reviewer-inbox/).
2. In VeriProof, choose **Revoke** for the dedicated lab key in **Config → Keys → API key** and confirm the key is no longer active. Remove or disable the lab rule through your sandbox's change workflow. Retain the test records according to your organization's policy.
3. In Copilot Studio, delete the draft agent created for this lab. In the same Power Platform environment, open **Connections** in the Power Apps maker portal and delete the dedicated lab connection. Delete the custom connector only if you created it for this exercise and nothing else uses it. [Delete an agent](https://learn.microsoft.com/en-us/microsoft-copilot-studio/authoring-first-bot?tabs=webApp#delete-an-agent), [Manage connections](https://learn.microsoft.com/en-us/power-apps/maker/canvas-apps/add-manage-connections).
