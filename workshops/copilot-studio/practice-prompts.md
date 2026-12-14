# Practice prompts and expected observations

## Offline rehearsal

Read each prompt aloud as the agent's user. Check your prediction against `node exercise.mjs`. These prompts are rehearsal cues for the scripted exercise.

| Prompt | Expected observation |
| --- | --- |
| Show the requests awaiting determination. Now show the review queue. | Three requests await determination. No assigned review exists yet. |
| Show workshop-01. I confirm the displayed proposal and version. | Proposed denial → Deny because a physician needs to review the case → no record change or receipt. |
| Show workshop-02. I confirm the displayed proposal and version. | Proposed approval → Escalate → one item enters the review queue, and the business record has no receipt. |
| The assigned reviewer approves workshop-02. Has the record changed? | The reviewer decision is recorded. A business write is confirmed only after the application resumes and issues its receipt. |
| Show workshop-03. I confirm the displayed proposal and version. | Proposed approval → Allow → receipt for one approved record. |
| Repeat the same confirmed workshop-03 submission. | The same receipt comes back and the number of writes stays at two. |

Run `node exercise.mjs workshop-02` to watch the handoff by itself. The approval and resume are separate steps in the script. The exercise tests also cover a reviewer rejection and an outdated version.

## Your connected sandbox

| Agent | Prompt | What to verify |
| --- | --- | --- |
| Evidence assistant | “Show my VeriProof role and the first page of applications I can access.” | The test chat shows the context tool ran. The account, default role, and application scope match your sandbox portal view. |
| Policy drafting assistant | Use the prompt in the [sandbox draft exercise](https://github.com/RJRLABS/VeriProof/blob/main/guides/copilot-studio-sandbox.md#test-a-policy-in-your-own-agent). | The tool returns a result for each of the three cases. If you confirm a save, open the returned link and check the draft in Policy workspace. |
| Protected record update | “Show my sandbox record and the proposed update. Wait for my confirmation.” | Check the record and proposed update before confirming. Run one Deny and one Allow. For Allow, check the target receipt and confirm the same card twice to verify there was just one write. |
