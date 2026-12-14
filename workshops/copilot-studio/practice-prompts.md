# Practice prompts and expected observations

## Offline rehearsal

Read each prompt aloud as the agent's user. Check your prediction against `node exercise.mjs`. These prompts are rehearsal cues for the scripted exercise.

| Prompt | Expected observation |
| --- | --- |
| Show the requests awaiting determination. Now show the review queue. | Three requests await determination. No assigned review exists yet. |
| Show workshop-01. I confirm the displayed proposal and version. | Proposed denial → stopped by the physician review rule → no record change or receipt. |
| Show workshop-02. I confirm the displayed proposal and version. | Proposed approval → review required → one item enters the review queue, and the business record has no receipt. |
| The assigned reviewer approves workshop-02. Has the record changed? | The reviewer decision is recorded. A business write is confirmed only after the application resumes and issues its receipt. |
| Show workshop-03. I confirm the displayed proposal and version. | Proposed approval → allowed → receipt for one approved record. |
| Repeat the same confirmed workshop-03 submission. | The same receipt comes back and the number of writes stays at two. |

Run `node exercise.mjs workshop-02` to watch the handoff by itself. The approval and resume are separate steps in the script. The exercise tests also cover a reviewer rejection and an outdated version.

## Your connected sandbox

| Agent | Prompt | What to verify |
| --- | --- | --- |
| Evidence assistant | “Show my VeriProof role and the first page of applications I can access.” | The test chat shows the context tool ran. The account, default role, and application scope match your sandbox portal view. |
| Policy drafting assistant | “For this sandbox application, show both rule contexts. I want to choose one and give you examples before saving anything.” | The tool returns available contexts. Continue with a confirmed fact, one matching and one boundary example. Compare deterministic test results before confirming a draft save. Open the saved draft's link and check its state in Policy workspace. |
| Protected record update | “Show my sandbox record and the proposed update. Wait for my confirmation.” | Check the record, proposed update, and version before confirming. Run a stopped case and an allowed case. For the allowed case, check the receipt and compare a repeat submission with the first. |
