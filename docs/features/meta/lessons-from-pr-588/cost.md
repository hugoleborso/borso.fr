# Cost of PR #588

| PR | Kind | Sessions | Cost | Final context | Cache-write ceiling | Review rounds | Swept by |
| --- | --- | --- | --- | --- | --- | --- | --- |
| #588 | feature | `session_01K69KnBXLbERBj8L19kfAAu`, and the pipeline's 24 agents inside it (4,365,297 subagent tokens, 690 tool calls, 12,873,906 ms, as the workflow reported) | $116.43 at worker epoch 8, read during the sweep with the session still running, so it includes this sweep and the next change of the session; whether it counts earlier epochs is unknown | 197,470 after the merge | $55.64 (6,954,429 tokens) at $8 per million | 1 technical and 2 visual reports | lessons from PR #588, in the shipping session |
