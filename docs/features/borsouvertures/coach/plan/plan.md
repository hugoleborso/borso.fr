# Plan — A coach that makes me better at chess

> Pair with [`../spec/spec.md`](../spec/spec.md).

## Shape

One session engine serves every skill. A **provider** turns content, generated positions or games into `TrainingCard`s. The engine asks them and appends a `ReviewEvent`. Everything shown about progress is a pure projection of the event log and the games. Adding a skill is one provider and one row in a table.

```ts
// domain/review-event.core.ts: CardKind gains
// 'tactic' | 'endgame' | 'pattern' | 'strategy' | 'word' | 'vision' | 'reflex' | 'blunder' | 'game'
// card id `<kind>:<subject>`, subject [0-9A-Za-z-]+

// site/src/training/training-card.core.ts
type Skill = 'tactics' | 'endgames' | 'openings' | 'patterns' | 'strategy' | 'words'
  | 'vision' | 'reflex' | 'blunders';
type LocalizedText = { en: string; fr: string };
type TextRef =
  | { kind: 'key'; key: TrainingTextKey; values?: Record<string, string | number> }
  | { kind: 'content'; text: LocalizedText };
interface TrainingChoice { id: string; label: TextRef }
type TrainingStep =
  | { kind: 'choice'; prompt: TextRef; choices: TrainingChoice[]; answerId: string; feedback: TextRef | null }
  | { kind: 'moves'; prompt: TextRef; solutionUci: string[]; acceptedFirstMovesUci: string[]; feedback: TextRef | null }
  | { kind: 'squares'; prompt: TextRef; answerSquares: string[]; feedback: TextRef | null };
interface TrainingBoard { fen: string; orientation: Side; introMoveUci: string | null; arePiecesHidden: boolean }
interface TrainingCard {
  cardId: CardId; skill: Skill; rating: number;
  board: TrainingBoard | null;
  steps: [TrainingStep, ...TrainingStep[]];
  explanation: TextRef | null;        // after the last step
  sourceUrl: string | null;           // Lichess problem or the game
}
// a provider: every card the skill can ask, built lazily for one session
interface TrainingSource {
  listCards: () => readonly TrainingCard[];   // stable ids, any order
}
```

`selectSessionCards({ cards, states, rating, today, count, seed })` orders due cards first, then unseen cards nearest the reader's rating, then the oldest seen. It is pure and shared by every skill.

## How each spec decision becomes code

| Spec ref | Where it lands | Self-check |
|---|---|---|
| 1, 18, 19 Coach | `site/src/coach/` (`coach-advice.core.ts`, `mission.core.ts`, `points.core.ts`, `celebration.core.ts`), `CoachScreen`, `CoachAvatar` | one test per advice and its priority |
| 2, 3 Session | `site/src/training/` (`training-machine.utils.ts`, `session-selection.core.ts`), `TrainingSession` | a missed card returns once, one event per first answer |
| 4, 5, 11 Problems | `scripts/puzzles/`, `content/puzzles/*.json`, `site/src/training/puzzles/`, `site/src/training/reflex/` | every line replays legally |
| 5, 7, 8, 9 Written content | `content/training/{endgames,patterns,strategy,words}.json`, `scripts/training/`, `site/src/training/content/` | content gate test, Stockfish check on move answers |
| 6, 10 Generated | `site/src/training/openings/`, `site/src/training/vision/` | seeded, so tests are stable |
| 12 to 14 Games | `site/src/games/`, `GamesScreen`, `GamePage` | recorded shapes for both sites, 403 and 429 |
| 17 Looks | `site/src/theme/looks.utils.ts`, one `data-look` token block per look, `lookId` and `coachCharacterId` in the persisted state, two pickers in the settings sheet | an unknown stored look falls back to the default |
| 15, 16 Ratings | `site/src/ratings/` (`training-rating.core.ts`, `opening-performance.core.ts`, `rating-gap.core.ts`), `ProgressScreen` | hand-computed examples |
| Tabs | `app-screen.core.ts`: `coach`, `train`, `games`, `progress`. Decks and Explore open from Train and mark it current. The Stats sections move into Progress | no screen of today is lost |
| Out of scope items | (out of scope) | none |

## Slices

1. **Foundation**, alone: card kinds, training types, selection, machine, session screen, training rating, points, four tabs with working plain screens, a `SOURCE_BY_SKILL` table with one stub per skill.
2. In parallel, disjoint folders: **Puzzles**, **Content**, **Generated drills**, **Games**, **Coach and progress**.
3. **Screens** of Games, Coach and Progress, then **Looks**, once the foundation is in.
4. **Integration**: the main session wires, sorts the catalogues, and runs the validations.

Each slice of step 2 owns its folders, and one top-level key of `en.json` and `fr.json`.

## Risk register

| Risk | Severity | Mitigation in plan | Detection if it slips |
|---|---|---|---|
| A new card kind enters deck retention or the daily opening plan | high | both read deck cards only, a test holds it | retention figure of a deck changes after a problem |
| Chess.com refuses the reader's import | high | serial, 4 s apart, stops on 403 and 429, resumes | `GameImportFailedError` in Sentry with the status |
| Hand-written chess is wrong | high | legality test, Stockfish check, second reading by another agent | the operator reports a card |
| Content files slow the first load | medium | loaded on first use, precached for offline | size printed by the build |
| Analysis freezes the phone | medium | in the worker, one position at a time, can stop | the screen stays usable during a visual pass |
| Two sessions of one card in a day inflate a rating or points | medium | first answer of a card per day counts | unit test |
| The iPhone home screen app loses its IndexedDB | medium | answers sync when signed in, games can be read again | unknown, no detection |

## Pre-flight gates

1. `pnpm --filter @borso-app/borsouvertures build`.
2. `pnpm --filter @borso-app/borsouvertures check:training`, the Stockfish check of the written content.
3. `/technical-validation docs/features/borsouvertures/coach/spec/spec.md`.
4. `/visual-validation docs/features/borsouvertures/coach/spec/spec.md`.

## Open questions / unknowns

- None.

## Missing technical skills

- None.
