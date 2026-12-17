# Govern a Salesforce Case priority change

Use the [build guide](https://docs.veriproof.app/agent-integrations/salesforce-agentforce/) for the commands, Salesforce setup and cleanup. You’ll run a local Agentforce draft with live Apex actions in your own test org. Use a new synthetic Case with a starting priority of **Low**.

## Check the starter

In this directory, use Node.js 22 or later. These checks use temporary credentials and a local test service.

```sh
npm ci --ignore-scripts
npm test
```

## Connect your test org

1. Give the workshop its own VeriProof application. Publish [the priority rule](policy/test_case_priority.rego) in enforcement mode for that application.
2. In Salesforce, create the signing certificate `VeriProof_Case_Execution`. Keep the private key in Salesforce. Run [the adapter](adapter.mjs) with its public certificate, your org ID, a dedicated adapter token and the application’s SDK key. Keep secret files outside the repository and restrict access to the operator and the adapter.
3. Route only POST requests for `/v1/sdk/governed-actions/start` and `/v1/sdk/governed-actions/complete` through your HTTPS proxy to `127.0.0.1:17182`. Turn off logging for request headers and bodies.
4. Open [the Salesforce project](dx/). Use a test org where these component names are available. If you already have a VeriProof integration, check for conflicts before deploying. A deployment can replace an existing action or connection.

In `dx`, sign in as the setup administrator using the guide’s `case-admin` alias. Check the Apex package before installing it.

```sh
sf project deploy start --dry-run --source-dir force-app --test-level RunLocalTests --target-org case-admin
```

Deploy `force-app` first. Set the HTTPS origin in [the named credential](dx/dev-config/main/default/namedCredentials/VeriProof_Case_Policy.namedCredential-meta.xml) before deploying `dev-config`. Store the adapter token as `AdapterToken` on the `CasePilot` principal. Assign the test user `VeriProof_Test_Case_Executor` and `VeriProof_Test_Case_Callout`. Keep [the draft](dx/workshop/main/default/aiAuthoringBundles/VeriProof_Case_Workshop/VeriProof_Case_Workshop.agent) local.

## Verify the result

Have the administrator create a Case at Low priority with `VeriProof_Pilot__c` checked. Give the test user edit access to that Case. Use its ID for every request. Check the saved priority in Salesforce after every request.

| Request | Expected priority | What to verify |
| --- | --- | --- |
| Medium | Medium | The allowed session includes the application report. |
| High | Medium | The rule denied the change. |
| Low with only the workshop adapter stopped | Medium | The action returned unavailable and left the Case alone. |
| Low after restarting the adapter | Low | A new session confirms the allowed change and report. |

Wait for each saved change’s report before stopping the adapter. End the preview and remove the temporary connection and permissions as described in the guide.
