---
name: quality-dashboard
description: Refresh the private borso.fr 3S board, the claude.ai dashboard showing Speed, Stability and Security for every app, plus the engaged weak points and the defect map. Use on "/quality-dashboard", "refresh the dashboard", or asks how the apps are doing on latency, errors or vulnerabilities.
---

# Refresh the 3S board

The board is a private claude.ai dashboard at https://claude.ai/artifact/SPfft3WuWwZh2YHRu3Ztab, made from the shared Dashboard Artifact type. `scripts/quality/dashboard/index.html` is its page and `scripts/quality/quality-dashboard.ts` builds its datasets. A session refreshes it because it holds the access CI lacks: AWS read, the Sentry MCP, the Pragma MCP and `gh`. [ADR 2026-11-04T1200](../../../docs/adr/2026-11-04T1200-the-quality-dashboard-is-a-private-artifact-a-session-refreshes.md) records why.

The table at the top needs no refresh. It queries Sentry and pragma each time somebody opens the board, with that reader's connectors, from the calls in `scripts/quality/dashboard/live-datasets.json`.

Refresh only when the operator asks.

## 1. Collect the snapshot

Goal: `<scratchpad>/quality-dashboard/snapshot.json` holds one key per source the builder cannot read itself. The builder refuses a malformed file and names each faulty key. `snapshotSchema` in `scripts/quality/quality-dashboard.core.ts` holds the shape of each. A source that cannot be read is `{ "unavailable": "<why, one sentence>" }`, never a zero and never a missing key.

What the shape does not say:

- **`sentry`**. Organization `borsofr`, region `https://de.sentry.io`, one project, and the `app` tag tells the applications apart. Call `search_errors` with `fields: ["app", "environment", "count()"]`: `rolling` over `7d`, `hour` over `12h`, `minute` over `1h`, and `weekly` once per Monday of the last eight weeks, with `query: "timestamp:>=<monday>T00:00:00 timestamp:<<next monday>T00:00:00"`. Leave out a week before the `app` tag existed (2026-10-26).
- **`sentryIssues`**. `{ "open": [], "closed": [] }`, every issue number by status. `search_issues` forgets the quiet ones: what `is:unresolved` over `90d` returns is open. For the others, from `BORSOFR-1` to the first 404, call `get_issue_activity`: closed only when its latest status line starts with `set_resolved` or `set_ignored`. Numbers count in base 32 without I, L, O and U.
- **`improvements`**. The Pragma MCP `list_improvements`, every item. No `kind` in the reply means the source is unavailable.
- **`dependabot`** and **`secretScanning`**. `gh api repos/hugoleborso/borso.fr/dependabot/alerts?state=open --paginate`, counted by `security_advisory.severity`, and `gh api repos/hugoleborso/borso.fr/secret-scanning/alerts?state=open`, counted. A 403 is the reason to record.
- **`ci`**. `scripts/quality/collect-ci-runs.sh <snapshot.json>` adds it.

## 2. Build the datasets

```bash
pnpm exec tsx scripts/quality/quality-dashboard.ts \
  --snapshot <scratchpad>/quality-dashboard/snapshot.json \
  --output <scratchpad>/quality-dashboard/datasets
```

On a malformed snapshot, fix the file, never the builder.

## 3. Upload and write the store

Upload each dataset file with the Artifact tool, `asset: true` and the board's url, one call per file. Then send one `ArtifactData` `batch` on the board's url, pinning `if_version` for every document that already exists, which you read first:

- `datasets/<name>`: only `source.url`, `updated` and `edit` change on a refresh.
- `datasets/live_*`: written only when `live-datasets.json` changed. `set` each entry whole, with `edit`, after running its call yourself exactly as stored.
- `files/index.html`: `{text: <the page file>, edit}`, only when the page itself changed.

Then read `data/users/me` doc `check` on the board. `checking` means read again, up to five times. `failed` names what the page threw. Fix what the code confirms, write and check again, at most twice. No document after two reads means nothing failed.

Never render or browse the published board.

## 4. Tell the operator

Give the link and the two or three values that moved. Say that an attached file is readable by anyone who can open the board, and that the numbers date from this refresh.

## Changing the page

Read the Dashboard type's own `SKILL.md` and `artifact-type/reference/design-defaults.md` before changing the page, and follow `/dataviz` for charts. The store refuses a document over 256 KB, so the data stays in assets. Every figure carries its `data-source`, and `data-field`/`data-where` where it is one cell, or the type reports it as a mis-marked number.

Two traps show only in the published page. The type runs each `<script>` in a scope of its own, so everything two scripts share goes on `window.s3`. And a card that floors at its widest child scrolls the whole board sideways on a phone. `pnpm exec tsx scripts/quality/check-dashboard-page.ts` renders the page locally and refuses both, and `pre-push` and CI run it when the page moves.
