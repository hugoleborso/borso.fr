# The repository holds its own rules, and only three skills stay

## Perspectives confronted

- [x] **Client / business** — the operator is the client. He named reliability and token cost first, then portability to another harness and to Talos (2026-12-13).
- [x] **Product** — the operator confirmed the spec, plan and validation chain stays mandatory (2026-12-13).
- [x] **Tech-lead** — the operator chose direct deletion over a replay experiment, because a revert restores a skill (2026-12-13).
- [x] **Developer** — the operator refused one check entry point that would run end-to-end tests locally (2026-12-13).
- [x] **Designer** — user confirmed degenerate because no screen changes.

## Why

An agent that works on this repository follows a rule when a gate refuses the mistake, and often misses it when a skill describes it. At least eight friction logs record a session that never loaded the skill holding the rule (measured, `grep -rn "never ran \`/route\`" docs/`). A skill is also read only by Claude Code, so Talos or another harness gets none of it.

- **Output metric**: fewer rules live only in prose. Count them with `ls .claude/skills`.
- **Input metric**: each deleted skill leaves no rule behind that a script, a gate or `CLAUDE.md` does not hold.

## Result

- `.claude/skills/` loses `plain-writing`, `code-standards`, `implementation` and `tech-lead-orchestrator`.
- `scripts/adr.sh new <slug>` writes a stamped ADR from the template, and the `adr` skill goes.
- `scripts/blueprint.sh show <id-or-layer>` prints a blueprint, so a plan step can inject it, and the `blueprint` skill shrinks to what the CLI cannot say.
- A commit that adds a file under `apps/` in a layer that has a blueprint is refused without `// @FollowsBlueprint <id>`.
- `/feature-pipeline` runs a workflow script saved in `.claude/workflows/`.
- A pull request that changes an API or a site without its spec and its validation reports fails a check that any harness meets. It asks for no plan, because a `/route` Tier 1 change has none.
- **Audience**: agents and the operator, inside the repository. Nothing is published.

## Use cases / edge cases

1. An agent adds `apps/pragma/api/src/x.service.ts` without a marker. The commit is refused and the message names the blueprint to copy.
2. An agent needs an ADR. It runs `scripts/adr.sh new <slug>` and fills the file. The existing ADR gates check it.
3. The plan step of the pipeline receives the blueprints of the layers the spec touches, printed by the CLI.

- A file in a layer with no blueprint is not refused.
- A file moved or renamed is not a new file.
- A work-in-progress push is never refused for a missing validation report, because a hosted container is lost when it stops and an unpushed branch goes with it. The check runs in CI.

## Questions, Options and Decisions

| Question | Options | Decision (date) |
| --- | --- | --- |
| Which skills stay? | all, or only those holding a counter-intuitive method | `dantotsu`, `after-task-kaizen` and `writing-for-agents` stay as method skills. The validation, specification, conception, route and open-pr skills stay, provisionally (operator, 2026-12-13) |
| Do the validators stay agents? | script only, or agents | Agents stay. A judgement on a diff is not a script (operator, 2026-12-13) |
| Do the Claude hooks stay? | remove, or keep | Keep (operator, 2026-12-13) |
| One `pnpm check` for everything? | yes, or no | No. End-to-end tests are too slow for local work (operator, 2026-12-13) |
| Where does the validation-report check run? | pre-push, or CI | CI. A pre-push refusal would strand unvalidated work in a container that is about to be lost |
| Does the check ask for a plan? | spec, plan and reports, or spec and reports | Spec and reports. PR #502 let a `/route` Tier 1 change walk its spec's *Behaviours* with no plan while this branch was open, and PR #516 made a site change need a technical-validation report too (merge of `main`, 2026-12-19) |
| Where does the Tier 1 rule live once `/implementation` is gone? | a skill, or `/route` and the brief hook | Step 3 of `/route` Tier 1 says it, and `spec-brief-runs-a-skill` lets a brief through when it names the spec's *Behaviours* (merge of `main`, 2026-12-19) |
| Is `impeccable` kept? | delete, or keep | Keep. It produced `apps/talos/DESIGN.md` and `apps/borsouvertures/DESIGN.md` (measured, `git log -- apps/*/DESIGN.md`) |

### Records

No table is created.

## Out of scope

- Turning the 34 `reviewer` bullets of `docs/standards/` into lint rules.
- Moving knowledge entries into gate messages.
- `open-pr`, `route`, `specification`, `technical-conception` and the two validation skills.
