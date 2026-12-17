# Follow a refund from Agentforce to Salesforce

A customer asks, “Did my $900 refund go through?” The reviewer approved only $600. Before you reply, find out what the payment processor issued.

This offline example uses fictional records. All you need is Node.js 22 or later. For the interactive version, open [the Agentforce workshop in VeriProof Learn](https://learn.veriproof.app/learn/agentforce).

## Run the case

From the repository folder that contains `package.json`, run:

```sh
npm run workshop:agentforce
```

Agentforce proposes the refund. The protected action returns an operation reference so the conversation can end while review continues. The request exceeds the agent’s $500 limit. The assigned reviewer opens a protected form from Teams and approves the eligible amount. The worker submits that amount and waits for confirmation.

Look for these two lines:

```text
Receipt RC-1042 matches RF-1042 for USD 600.
Salesforce update: The processor issued $600. The posting date is unknown.
```

The receipt tells you what to say. “We issued a $600 refund. I don’t have a posting date yet.”

## Try another outcome

Run one command at a time. Each starts a fresh case.

| Command | What to check |
| --- | --- |
| `npm run workshop:agentforce -- pending` | Stop before confirmation. Open [cases.json](cases.json). Two receipts show $600. Which one matches the operation and currency? |
| `npm run workshop:agentforce -- decline` | The reviewer declines. The case ends before the worker sends a payment. |
| `npm run workshop:agentforce -- routine` | The $400 refund falls within the limit. Find the receipt that confirms processing. |

If a receipt is delayed, look up the original operation. Sending a new refund could pay twice. The [decision logic](transitions.mjs) returns the same receipt when you look it up again.

If npm can’t find the script, check that you opened the repository root. From this workshop folder you can also run `node exercise.mjs` or `node exercise.mjs pending`.

## Try a live Salesforce action

The [Case starter](build/README.md) takes you into your own Salesforce test org. Ask Agentforce to change a Case priority and compare the VeriProof decision with the value Salesforce saved.
