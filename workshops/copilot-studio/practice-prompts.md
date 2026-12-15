# Practice prompts and expected observations

## Offline rehearsal

Read each prompt aloud as the agent's user. Check your prediction against `node exercise.mjs`. These prompts are rehearsal cues for the scripted exercise.

| Prompt | Expected observation |
| --- | --- |
| Show the requests awaiting determination. Now show the review queue. | Three requests await determination. No assigned review exists yet. |
| Show PA-1042. I confirm the proposal for version 3. | Proposed denial → Deny because a physician needs to review the case → no record change or receipt. |
| Show PA-2086. I confirm the proposal for version 2. | Proposed approval → Escalate → one item enters the review queue, and the business record has no receipt. |
| The assigned reviewer approves PA-2086. Has the record changed? | The reviewer decision is recorded. The application resumes separately and issues a receipt for version 3. |
| Show PA-3091. I confirm the proposal for version 4. | Proposed approval → Allow → receipt for one approved record at version 5. |
| Repeat the same confirmed PA-3091 submission. | The same receipt comes back and the number of writes stays at two. |

Run `node exercise.mjs PA-2086` to watch the handoff by itself. The approval and resume are separate steps in the script. The exercise tests also cover a reviewer rejection and an outdated version.

## Your connected sandbox

| Agent | Prompt | What to verify |
| --- | --- | --- |
| Evidence assistant | “Show my VeriProof role and the first page of applications I can access.” | The test chat shows the context tool ran. The account, default role, and application scope match your sandbox portal view. |
| Policy drafting assistant | Use the prompt in the [sandbox draft exercise](https://github.com/RJRLABS/VeriProof/blob/v1.1.4/guides/copilot-studio-sandbox.md#test-a-policy-in-your-own-agent). | The tool returns a result for each of the three cases. If you confirm a save, open the returned link and check the draft in Policy workspace. |
| Protected record update | “Show my sandbox record and the proposed update. Wait for my confirmation.” | Check the record and proposed update before confirming. Run one Deny and one Allow. For Allow, check the target receipt and confirm the same card twice to verify there was just one write. |
