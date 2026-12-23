---
status: done
summary: An assistant proposes, votes, declares, refuses and reads the ranking for the member who allowed it, through eleven tools at /mcp that follow the rules of the screens.
artifacts:
  - apps/mois-des-darons/api/src/mcp/
  - apps/mois-des-darons/api/src/me/me-tools.controller.ts
  - apps/mois-des-darons/api/src/tasks/tasks-tools.controller.ts
  - apps/mois-des-darons/api/src/tasks/task-tool.service.ts
  - apps/mois-des-darons/api/src/successes/successes-tools.controller.ts
  - apps/mois-des-darons/api/src/standings/standings-tools.controller.ts
  - apps/mois-des-darons/test/mcp-utils.ts
  - apps/mois-des-darons/VOCABULARY.md
  - scripts/check-pure-modules-have-callers.sh
---

## For the next slices

- `createApp(readAssistantNow)` takes the clock of the tools. The default is real time, so an assistant on a preview lives at the real date.
- `ToolCaller.connect(browser, now)` in `test/mcp-utils.ts` connects an assistant. `call` gives the raw reply, `read` the parsed body, and `moveClock` moves the clock of the tools only. Slice 16 can use it in its month scenario.
- `tool-budget.test.ts` builds its own month, because the seed comes in slice 16. Slice 16 replaces `seedMonth` with the seed and checks the limits again.
- A new route fails `tool-coverage.test.ts` until it has a tool or a reason in `TOOL_EXCLUSIONS`. It also needs its line in `test/route-gates.test.ts`.
- New refusal code `task-title-ambiguous`. Only a tool answers it, but the refusal labels of slice 11 are typed on the whole list.

## Choices, for the pull request

- A title must match in full, case and accents ignored. A part of a title is refused, because a wrong guess would score the wrong task.
- Two tasks can share a title, for instance when a discarded one is proposed again. The tool then asks for the identifier.
- `list_tasks` says of each adopted task whether the member already reached its limit, so one call answers what is left to do today.
- `get_standings` gives the race only when asked, because it holds one number per member and per day.
- `list_successes` gives the 20 newest and the total, and at most 50 at a time.
- A tool refuses a field it does not know. An assistant that sends a photo is told so.
- The log holds the route of a tool, not its name. `refuse_task` beside the identifier of an admin would say how they voted.
- No product event for a tool call, since the spec lists five events. The tools still emit those five through the services.

## Differences from the plan's file list

- No `tool-refusal.core.ts`. Every refusal is already a `CompetitionRefusalError`, and `tool-result.core.ts` shapes it.
- `tasks/task-tool.service.ts` is new. `tasks.service.ts` cannot read the successes, which already read the tasks.
- `me/me-tool.core.ts` and `standings/standings.schema.ts` are new.
- `scripts/check-pure-modules-have-callers.sh` exempted pragma's `tool-coverage.core.ts` by its path. It now exempts that file in every app.

## Checks

The 485 core tests pass at 100% coverage and the 172 back-end tests pass on Postgres. No mutant survives in the pure and adapter files changed. Lint, format, types and knip pass.

Measured against the budgets, on the month the test builds (8 adopted tasks, 3 at the vote, 6 members):

| What | Spent | Limit |
|---|---|---|
| Tool list | 3,769 | 7,000 |
| Propose three ideas | 434 | 600 |
| What can I still do today | 1,901 | 2,500 |
| I did the dentist | 103 | 200 |
| Who is winning | 639 | 1,500 |
| What waits for my vote, give 30 to the first | 1,334 | 1,500 |

The two task lists grow with the number of tasks. The first passes its limit at about 11 adopted tasks (inferred from 1,901 characters for 8), so slice 16 has to look at them on the seed. No real Claude client connected, and DSQL was not called.
