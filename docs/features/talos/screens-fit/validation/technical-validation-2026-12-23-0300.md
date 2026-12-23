# Technical validation — Every Talos screen fits, with no unnecessary text

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: 95a0b8cc788213457d6e43ba4cf61ee678ee83bc
- Run at: 2026-12-23T03:10:22Z
- Round: 2
- Reviewed: 8311f3d8198ae730d1bfd69b508bb55fe5cd9e10
- Previous report: [`technical-validation-2026-12-23-0124.md`](technical-validation-2026-12-23-0124.md), which reviewed 701e02038f70faed14ac8db416128dc507685c61
- Touched workspaces: @borso-app/talos, `site/src` only. `apps/talos/api`, `packages/shared` and the other apps also moved since round 1. The brief gives them their own report, so no row here grades their code.

This round reads `git diff 701e02038f70faed14ac8db416128dc507685c61..HEAD -- apps/talos/site`, 14 files, changed by commits 10b91c412 and 30b051d5d. No commit message after round 1 dismisses a Talos finding.

Paths are under `apps/talos/site/src/`, and organisms are under `components/organisms/`, unless written in full.

12 use cases stay routed to /visual-validation; out of scope for this report. None is walked again.

"Probe" means the code was changed, the named test file was run with `vitest run --project core`, and the file was restored. Every probe below turned its test red.

## A. Correctness vs spec

Only the behaviour the fix changed is walked again.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B14 | The title takes the place of the path and is not repeated in the text, wherever its line stands | brain-page-title.core.ts:13-18, BrainPageView.tsx:98 | `lines.findIndex((line) => line.startsWith(TITLE_PREFIX))`, the same first match as `readPageTitle` in apps/talos/domain/markdown-page.core.ts:21 | PASS |
| A02 | B14 | Links and marks in a title are drawn, sanitised, and a link opens inside the app | BrainPageView.tsx:113, lib/markdown.utils.ts:17-19 | `<MarkdownHeading html={renderTitleToSafeHtml(title)} onClick={onLinkClick} />`; `DOMPurify.sanitize(marked.parseInline(…))` | PASS |
| A03 | Product choices | A long press on the title still shows the path | BrainPageView.tsx:91-95 | `openActionSheet({ title: titleText, subject: { kind: 'page', path } })` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | C02 (blocking) — mutation gate stopped without `ResizeObserver` | `10b91c412` lib/clipped-text.adapter.test.ts:17-33 stubs it in `beforeEach`. The gate now exits 0, `clipped-text.adapter.ts` 12 killed of 12 | PASS |
| R02 | D02 (blocking) — learnings link on « Aujourd'hui » untested | `30b051d5d` App.test.tsx:371 `querySelector('main a[href="/learnings"]')?.textContent).toBe('2 apprentissages à trancher')`. Probe: link deleted from TodayOverview.tsx, red | PASS |
| R03 | D13 (blocking) — no history button on « Brouillons » untested | `30b051d5d` ProposalBoard.test.tsx:425 `expect(findButton(tree, 'Historique (1)')).toBeUndefined()`, then defined on « Propositions ». Probe: `drafts: ProposalHistory`, red | PASS |
| R04 | D47 (blocking) — text viewer on a memory page, a commitment and a proposal untested | `30b051d5d` BrainPageView.test.tsx:163, CommitmentDetail.test.tsx:117, ProposalView.test.tsx:169 (reason) and :179 (draft). Probe: `LongText` replaced by a `div` in each of the four places, one at a time, red each time | PASS |
| R05 | A18 (non-blocking) — title drawn twice, marks shown raw | `30b051d5d` BrainPageView.test.tsx:138 `expect(screen.getAllByText(/Point avec/)).toHaveLength(1)`, on a page whose title follows « Une note. » | PASS |
| R06 | D01 (non-blocking) — tab order | `30b051d5d` App.test.tsx:370 `toStrictEqual(["Aujourd'hui", 'Semaine', 'Focus'])`. Probe: order reversed, red | PASS |
| R07 | D05 (non-blocking) — meeting absent from « Semaine » | `30b051d5d` App.test.tsx:441 `not.toContain('Revue trimestrielle Atlas')`. Probe: meeting drawn on « Semaine », red | PASS |
| R08 | D35 (non-blocking) — long press on the page title | `30b051d5d` BrainPageView.test.tsx:153 `expect(sheet.textContent).toContain(MEETING)`. Probe: `press.handlers` removed, red | PASS |
| R09 | D37 (non-blocking) — « Ajouter » in the passkeys sheet | `30b051d5d` App.test.tsx:297-299 `querySelector('dialog')?.contains(getButton(tree.container, 'Ajouter'))`. Probe: button removed, red | PASS |
| R10 | D44 (non-blocking) — « Rien à décider » also matched the old sentence | `30b051d5d` ProposalBoard.test.tsx:224-226 `.toBe('Rien à décider')`. Probe: old sentence restored, red | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 14 changed site files | exit 0, nothing printed | PASS |
| B02 | No `any`, no assertion beyond `as const` and `as unknown` | `grep -nP '\bany\b'`, `grep -nP '\bas (?!const\b\|unknown\b)'` on the same files | Only test titles in English prose match | PASS |
| B03 | Typecheck | `pnpm run typecheck` in `apps/talos` | exit 0 | PASS |
| B04 | Standards checklist, every `reviewer` bullet | `components/atoms/MarkdownHeading.tsx`, new, read in full with the `atom-plain` blueprint. The changed parts of the other source files read against the same bullets. No talos `VOCABULARY.md` or `INVARIANTS.md` changed | No finding. The disable reason in `MarkdownHeading.tsx` holds: the handler acts only on a clicked anchor (lib/in-app-link.hook.ts) | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed 701e02038f70faed14ac8db416128dc507685c61 --coverage --reporter=verbose` (36 files, 281 tests, coverage 100 %; `App.test.tsx`, `BrainPageView.test.tsx`, `CommitmentDetail.test.tsx`, `ProposalBoard.test.tsx`, `ProposalView.test.tsx`, `clipped-text.adapter.test.ts` among them) | 0 | PASS |
| C02 | @borso-app/talos | `scripts/mutate-changed.sh 701e02038f70faed14ac8db416128dc507685c61 apps/talos/site` (3 files, 32 killed of 32) | 0 | PASS |
| C03 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed 701e02038f70faed14ac8db416128dc507685c61 --reporter=verbose` (33 files, 253 tests). It ran because `api/` moved for the wide events | 0 | PASS |
| C04 | @borso-app/talos | every `*.utils.ts` has a sibling test | 0 | PASS |

The mutation run covers `site` only. The gated files of `apps/talos/api` belong to the wide-events report.

## D. Test coverage of spec

Rows R02 to R10 hold the coverage round 1 asked for. The rows below cover what the fix added.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B14: a title below other text is said once | « blanks a title below other text, and keeps the paragraphs around it apart » brain-page-title.core.test.ts `toBe('Une note.\n\nVitres.')`; BrainPageView.test.tsx:138 `toHaveLength(1)` | PASS |
| D02 | B14: a `# ` line inside a code block stays in the text | « keeps a comment inside a code block, and blanks a title below a closed one » brain-page-title.core.test.ts ``toBe('```sh\n# installer\n```')`` | PASS |
| D03 | B14: a link in a title is a link, without brackets | « says a title written below other text once, with its link in place of the brackets » BrainPageView.test.tsx:136, `getByRole('link', { name: 'Agathe' }).getAttribute('href')).toBe(…)` | PASS |
| D04 | A title cannot carry a script | « removes an inline handler » lib/markdown.utils.test.ts `toBe('<img src="x">')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none in `site/src` | Does the fix write to a database or keep state? | The site part of the diff read whole. It adds pure functions, one atom and tests, and no `Map`, `Set` or `let` at module level in a source file. The `api/` files belong to the wide-events report | PASS |

## Blocking findings

- None.

## Non-blocking findings

- None.

## Notes

- When the first `# ` line of a page is a comment inside a code block, `readPageTitle` (apps/talos/domain/markdown-page.core.ts:21) still takes it as the title, so the header would say « installer » above a page titled « Serre ». This is read from the code, not run. The function predates this branch and the fix leaves such a page's text whole. Should it skip code blocks as `blankTitleLine` now does?
- The two questions round 1 raised about `Icon.tsx` and the return type of `CommitmentWithSources` are settled in `30b051d5d`: both leftovers are gone.

## Verdict: PASS
