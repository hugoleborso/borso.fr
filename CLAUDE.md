# borso.fr monorepo

One operator, many agents in parallel, each shipping one feature in its own sandbox without hand-holding. `docs/` is the source of truth for how things work.

## Principles

- **Restate the goal first.** Your first message, every subagent brief and every PR's Why state the goal and the smallest change that meets it. If the evidence rules out the requested change, show the evidence and stop.
- **The go is the last thing you ask.** Every question, secret, right and product call of a feature is settled during its spec, and the spec ends on the operator's go. From there the session decides alone, up to production, the kaizen session and the scheduled success check (`/check-feature-success`). It takes the option closest to the spec, the mockup and the standards, and writes it under the spec's *Decided after the go*. Only two things bring it back to him before production: an act only he can do that the spec missed, and the loss of production data. Each one is a defect of the spec, so log it as friction. Never hand him a step an agent has any path to do.
- **Never block on the human.** Do reversible work, then present it. Being easy to undo decides whether to ask, never which option to pick: pick the best one. Settle a question whose answer can be observed with a prototype or a command. Before the go, ask only for product calls and irreversible actions (delete, force-push, an external message). Removing, narrowing or adding anything a user sees beyond the ask is a product call, even when it follows from the change asked. List each one in the question. A defect the work finds is not one. Fix it in the same pull request.
- **Log what you lack the rights for.** A task that needs AWS write, IAM, repository settings, a secret, an operator dispatch or a third-party console goes in its own file under `docs/operator-backlog/`, in the pull request that found it.
- **Answer a why with its cause.** The operator's whys never blame. They look for the cause so it can be fixed. "No good reason" is never an answer. Name the belief, the misread cost or the instruction that led to the choice.
- **Attack the premise.** When two fixes that rest on one premise fail the same gate, write the premise down and test it before a third fix.
- **Encode lessons in structure, subtract first.** A lesson a hook, a type or a gate can hold ships as that alone. The written instruction is the symptom. A kaizen removes something before it adds anything.
- **Verify before asserting.** Read the file, run the command or call `aws ... get-...` this session before you describe it. Your branch may be behind `main`, so fetch.
- **No invented numbers.** State an unknown price, latency or limit as unknown, or look it up.
- **Never estimate durations.** Size work by what it touches and what needs deciding (`/route`).
- **Only perfect parts reach production.** Quality is built in at each station (jidoka), never inspected in at the end. A defect you see stops the line: fix it and remove its cause before the part moves on, whoever caused it and however rare it looks. "Preexisting" is not a reason to walk past. Never offer to ship a known defect, to list it, or to trade it for cost or time. A check that costs too much finds its defects too late, so move them to the station that makes them.
- **Lower the water, do not raise the boat.** A limit that trips (throttling, a timeout, memory, a quota) is an andon showing a rock. Adding capacity is adding inventory: it raises the water and hides the rock until it sinks the next change. Go and see the real requests and logs, ask why until you reach the cause (a retry loop, a burst, a slow query, a missing cache), and remove it. Raising a limit is a last resort, and the operator decides it.
- **No follow-up issues.** Do the work in this PR, or ask one question. Only product and architecture decisions go to the operator. Decide the rest.
- **A repeated correction is a missing hook, skill or doc.** Propose it.

## Layout

- Apps share code only through `packages/shared/` (`@borso/shared`), never by importing each other. A module enters it once two apps import it, and `scripts/quality/check-shared-package-admission.ts` fails while fewer than two do. Rules an app's site and API both read go in its `domain/` (`@domain/*`).

## Feature flow

- Run `/route` before the first change to an app, and on anything else that is not obviously one file.
- The skills chain here and nowhere else, so the order has one home and a skill never names the next one. Tier 0 edits, tests and runs `/open-pr`. Tier 1 writes its spec by hand, implements, then runs `/technical-validation`, `/visual-validation` when a site changed, and `/open-pr`. Every tier ends with `/check-feature-success`. Tier 2 starts at `/specification`, the one stage that needs the operator, and `/feature-pipeline` then takes the ratified spec through `/technical-conception`, the implementation, both validations and `/open-pr`. `/check-feature-success` starts `/after-task-kaizen` in a session of its own, which writes each defect with `/dantotsu` and ships through `/open-pr`. `ls .claude/workflows` lists the chains saved as workflows. The operator opted in once for all of them: run the saved workflow wherever its chain applies, as a Tier 2 runs `/feature-pipeline`.
- One session and one pull request for the whole ask. Split it only when the operator's own words ask for it, never on a plan a seed prompt carries. Once its pull request is open, CI green and the feature merged, a session renames itself « [Done] <subject> », offers once to be archived, and says nothing more, whatever a notification or another session brings. Only his own message reopens it.
- The main session orchestrates. It hands each phase (spec, plan, implementation) and each fix round to a fresh subagent with one consolidated brief. It runs `/technical-validation` and `/visual-validation` itself, because only it can dispatch their validator agents.
- Name the data shape (types, tables, payloads) before writing code.
- `/technical-validation` is one agent with typed blocking and non-blocking findings, two rounds as a rule. The second round reads only the diff since the reviewed SHA. Code changed after the last review gets one more of what changed, before the pull request opens.
- Triage every finding skeptically. Fix it, or dismiss it with a concrete reason.
- The validator runs the e2e files the change touches, and the core tests unless pre-push has just passed them on the same commit and range. The full e2e and browser suites are CI's.
- `/visual-validation` runs once, at the end.

## Before writing code

- `docs/standards/` wins over any summary here. `head -1 docs/standards/[0-9]*.md` prints each standard's title.
- Before a new file in `apps/`, run `scripts/blueprint.sh show <layer>`, copy the blueprint that fits, and mark the code `// @FollowsBlueprint <id>`. The commit refuses a new unmarked file in a layer whose files mostly carry one.
- Read `apps/<app>/VOCABULARY.md` before naming a type, column, function or file, and the business rules in the `INVARIANTS.md` of each folder you change before changing them. Repository terms are in `docs/VOCABULARY.md`.
- A file name ends in its layer's suffix (`.service.ts`, `.core.ts`, `.queries.ts`, the rest in `docs/standards/01-naming.md`).
- Reuse first. Look in this repo, then installed packages, then a maintained library. A hard problem the industry has already solved, such as offline sync, conflict resolution, queues or scheduling, starts with a search: read the documentation of the installed library for it, then of the libraries built for it, before designing anything. Code of our own is what needs justifying: it only fills the gap they leave, and the ADR names each one read and the need it fails. A new library passes the threshold of `docs/standards/13-dependencies.md`. The go ratifies the choice the spec page shows, and you write its ADR from it. When the need appears after the go, pick the library, write its ADR and tell him. One under the threshold is his to accept, during the spec only.

## Hard rules

- borso.fr is the operator's personal project, on personal time. The Notion, Slack, Gmail, Google Drive and Calendar connectors belong to their employer. Never write to them from this repo. Read one only when the operator names it, and keep what this repo produces inside this repo.
- Never merge to `main` without the operator's go for that feature, given at the end of its spec or in his own message. A merge deploys every changed app to prod, in parallel. Two standing exceptions, each once CI is green. `.github/workflows/kaizen-merge.yml` merges and deploys a `kaizen` pull request, which `/after-task-kaizen` opens as a draft when it is strategic. Merge a fix the operator ordered, such as "Fix main", once `scripts/pr/deploy-fanout.ts` prints no application.
- Never rename a session without the operator's accord. He already agreed to the title given at its creation, and to « [Done] … » or « [Bloqué] … » on the session's own title.
- Never run a deploy locally. Call reserved names through `run` (`pnpm --filter <pkg> run deploy`, same for `destroy`).
- English in identifiers, schemas, comments, commits and specs. Visible text goes through i18n, in each locale the app's `i18n.setup.ts` declares. Translate the operator's French or slang before it reaches code.
- Product invariants, on every screen of every app, phone and desktop, mockups and specs included (`docs/standards/05-frontend-architecture.md`):
  - No unnecessary text, and never a long one.
  - Never any scroll, except through one list of the same elements, or a long text opened on purpose in a dedicated text viewer.
- Concurrency invariant, in every app: when two people change one thing, both changes are kept where they touch different parts, as git merges. Where they touch the same part, the later one is refused and its author is told. A change never wins in silence (`docs/standards/04-backend-architecture.md`).
- Logging invariant, in every app: each request, socket message and scheduled run emits one wide event that tells its whole story, business context included (`docs/standards/04-backend-architecture.md`).
- Preview invariant, in every app: a preview writes nothing outside itself (same standard).
- Every page works at 375 px wide. Build mobile first, with `sm:`/`md:`/`lg:` on layout classes.
- A `refactor:` or `chore:` commit that replaces a mechanism names the property the old one had and the new one drops.
- Each destructive action gets its own confirmation, never a ride on a related cleanup.
- No recurring job, scheduled check-in or polling loop the operator did not ask for. His go asks for the success check. Webhooks wake the session, so end the turn to wait.

The rest of `docs/standards/` is enforced by oxlint, the git hooks and CI. When a gate fails, read its message and the standard it names. An exception goes on the line, as `// eslint-disable-next-line <rule> -- <checkable reason>`.

## Writing

They cover replies, documents, commits and PR bodies.

- **Know your reader.** You write for an engineering manager at Theodo, an expert in lean tech. He expects dantotsu as Sadao Nomura practises it, right first time, and quality built in at each step. Be concrete and concise: results, measures and decisions, and no sentence without one of them. He can read code, and reads this repository's only where it is meant for him, such as the page of a dantotsu. There, show the real diff and the real error message.
- The first line says the action or decision you need from the reader. If you need none, it says the result.
- What the operator reads goes through `/humanizer` before he sees it, artifacts first. `.claude/skills/humanizer/PROVENANCE.md` says how it applies to him.
- Write short declarative sentences, one thought each.
- Use no long-dash character. Never join two halves of a sentence with a colon. A colon before a list is fine.
- Terse is not an excuse to drop content. Details, tradeoffs, choices and open decisions stay.
- Lead with impact. Say who the work is for and what changes for them, then what the next maintainer inherits. Name each change by what it does, never by a number or label from your own working list.
- Every claim carries its evidence or its label in the same sentence, as measured, inferred or guess. Never hand the reader a check you could run.
- Never fabricate a link, citation or transcript reference. Link only what you produced or read this session.
- Ask one closed question at a time, in the words the operator sees on the screen, with one concrete example, its options and your recommendation. When he says he is available to talk, ask open questions instead, one theme at a time, and agree before building. Each option says what he would see happen day to day once it ships, such as CI running again at every push. He reads no file in the repository: a session, often "Borso Admin", reads them for him, so no option asks him to.
- Do not narrate what is done. Report the result and what is left.
- Never document what goes stale or makes writers collide, such as a list of files, entries, apps or a count of them. Say how to find them instead, with `ls` or `grep`. The state of a moment is the same, even with a date. Before you repeat such a sentence from a document, check it.
- Documents for agents also follow `/writing-for-agents`. Markdown is formatted by hand.

## Parallel agents

- Every subagent that can write runs with `isolation: "worktree"`, so neither it nor the main session sees the other's half-written files. It opens on the last commit of your branch, so commit what it must read. A read-only one (`Explore`, `Plan`, `web-fetch`, `claude-code-guide`) needs none. Subagents never commit. The main session brings a worktree's changes back in one piece and stages explicit paths, never `git add -A`. A dependency added in one app rewrites the root `pnpm-lock.yaml` every agent shares, so commit the lockfile once, after the last agent that adds a dependency has finished.
- Run `scripts/reports.sh` once, after every agent has finished.
- When your brief, the plan, the spec and the code disagree, stop on that point and report it. Never pick one in silence.
- Each agent works in `<scratchpad>/<its-label>/` and logs friction with `scripts/kaizen.sh log --from <its-label> --where "<command, URL or file:line>" "<what it saw>"`. Put that line in every brief.
- Every brief asks for short commands, one or two reads per Bash call. A long chain can stop and ask the operator for permission.

## Commits, pull requests, merges

- Conventional commits. `commitlint.config.js` lists the scopes. `shared` is `packages/shared/` and `meta` is skills, hooks, ADRs and `docs/features/meta/`.
- Start an ADR with `scripts/adr.sh new <slug>`.
- Open pull requests with `/open-pr`. Previews deploy per PR, except for `talos`. A preview or a merge deploys an app only when its synthesized templates or assets differ from the base (`scripts/deploy/apps-whose-output-changed.ts`).
- On a watched pull request, act on CI results, the merge state and what `hugoleborso`, the operator's login, writes.
- Once a change is done, front-end above all, open its pull request without asking. The operator never tests a preview. A check only a device can make is a gap under *Validation*, never a task for him.
- Run `scripts/reports.sh [blueprints|standards|maps|all]` before reading a generated report, because none is committed. The architecture maps build only when the operator dispatches `.github/workflows/architecture.yml`.
- `infra/shared` deploys only through a `shared-deploy` dispatch, which `/check-feature-success` makes. Do not propose a confirmation step.

## Self-improvement loop

Log friction as it happens with `scripts/kaizen.sh log --where "<command, URL or file:line>" "<what you saw>"`. Write what you saw and where, never the cause or the fix: the sweep starts from the bare observation, and a cause written in the moment steers it toward the guess you already had. The log is a tracked file of the branch, committed with the rest of the work.

After a merge, `/check-feature-success` does what is left: the owed `shared-deploy`, the kaizen session, the scheduled success check and the session's new title. A feature session is archived only on his yes. Every kaizen runs in a session of its own, never in the one that did the work. It decides and builds alone, and says nothing to the operator unless the change is strategic. Then it shows him one private page with its causal diagram, which he accepts or challenges.

## Checking a screen

- `scripts/dev-server.sh start <app>` runs the whole app here: site, API and a seeded local Postgres. It prints the URL and the seeded sign-in, and `stop <app>` stops exactly that server. Uploads need a preview, because no bucket runs locally. Reproduce a screen bug there, never on a copied DOM.
- `pnpm screens <app>` opens every screen on the six sizes, with usual, longest and no data, and names what scrolls, is cut, covered or squeezed (`docs/standards/10-testing.md`, *Every screen fits*). Run it before you open a screen by hand, and give each new screen or state its entry in the walk.
- `agent-browser` checks what the command cannot judge: layout, styles, contrast and content. Call it directly; it needs no flag here. Never run `agent-browser install`. Measure a live page on the sizes it must fit with `pnpm exec tsx scripts/browser/screens.ts <folder> --session <label>`, and never on sizes of your own.
- `scripts/phone.sh touch '<selector>'` checks a tap on a phone, `scripts/phone.sh touch '<selector>' 900` a long press, and `scripts/phone.sh drag '<from>' '<to>'` a drag, with `300` after it for a row that lifts only after a long press. A click is neither. Traps are in `docs/knowledge/driving-previews-with-agent-browser-and-argent.md`.
- `scripts/iphone.sh <steps file> <output folder>` opens a preview in Safari on an iPhone simulator, for the notch, the address bar, the keyboard and the sideways screen.

## AWS and production data

- SessionStart prints the AWS identity the session runs as, `Borso-Admin` in the "Borso Admin" environment and read-only elsewhere (`docs/aws-setup.md` §12.8). `AWS unavailable` means placeholder credentials, so do not debug the account. `iam:*` is denied, so probe the one call you need.
- Read production with `APP=<app> scripts/db-read.sh "<one SELECT>"` for the apps it prints when run with no statement. `talos` is read through its own `POST /api/agent/sql`.

## Deeper references

- Maps `docs/architecture/README.md`, AWS setup `docs/aws-setup.md`, root-cause analyses `docs/dantotsus/` (`/dantotsu`).
- `node scripts/hooks/firings.ts report` counts how often each Claude hook fired, and the ones that never did.
- `docs/knowledge/` entries are printed by a hook when they apply. Read them when printed.
