import { makeBotSettings, playBotGame } from '@api/bots/bot-game.test-utils';
import type { ActionRecord } from '@domain/action.types';
import type { GameSettings } from '@domain/game-settings.types';
import type { GameState } from '@domain/game-state.types';
import { reduceRecord } from '@domain/reduce.core';
import type { Page } from 'playwright';
import type { BrowserTable } from './browser-table.test-utils';

const RECORD_BUDGET = 3000;
const OWN_SEAT = 0;
const LATEST_RECORDS_SENT = 20;
const LAYERS_AN_ESCAPE_CLOSES = 2;

export interface BotWalkGame {
  readonly settings: Partial<GameSettings>;
  readonly seed: number;
}

interface WalkStep {
  readonly record: ActionRecord;
  readonly state: GameState;
}

function applyRecord(state: GameState, record: ActionRecord): GameState {
  const reduced = reduceRecord(state, record);
  if (reduced.kind === 'refused') throw new Error(`Refused record ${record.revision}`);
  return reduced.state;
}

// @FollowsBlueprint test-fixtures-object-mother
export function playWalkedGame({ settings, seed }: BotWalkGame): WalkStep[] {
  const { initial, records } = playBotGame({
    settings: makeBotSettings({ mapLayout: 'generated', mapSeed: `still-${seed}`, ...settings }),
    profiles: [{ level: 'casual', style: 'merchant' }],
    seed,
    recordBudget: RECORD_BUDGET,
  });
  const roster = initial.seats.map(() => ({ kind: 'human' }) as const);
  let state = initial;
  return records.map((played) => {
    const isStart = played.action.type === 'game-started';
    const record = isStart
      ? { ...played, action: { type: 'game-started', roster } as const }
      : played;
    state = applyRecord(state, record);
    return { record, state };
  });
}

function nameRecord({ actor, action }: ActionRecord): string {
  if (actor.kind === 'clock') return action.type;
  return `${actor.seat === OWN_SEAT ? 'own' : 'other'} ${action.type}`;
}

function nameSituationWhereAControlAnswersAlike({ phase, turn, trades }: GameState): string {
  const isAsked = trades.some(
    ({ recipients, answers }) =>
      recipients.includes(OWN_SEAT) && answers.every(({ seat }) => seat !== OWN_SEAT),
  );
  const isWatching = turn !== null && turn.seat !== OWN_SEAT;
  return `${isWatching ? 'watching' : phase}${isAsked ? ' an offer' : ''}`;
}

async function pressNewControl(
  page: Page,
  situation: string,
  pressed: Set<string>,
): Promise<string | null> {
  const known = [...pressed].filter((key) => key.startsWith(`${situation}: `));
  const label = await page.evaluate(
    ({ known: labels, prefix }) => {
      // eslint-disable-next-line unicorn-js/consistent-function-scoping -- Playwright serialises this callback into the page, where an outer helper does not exist
      const readLabel = (control: Element) =>
        (control.getAttribute('aria-label') ?? '').replaceAll(/\d+/g, '#').split(',')[0] ?? '';
      // eslint-disable-next-line unicorn-js/consistent-function-scoping -- Playwright serialises this callback into the page, where an outer helper does not exist
      const isInReach = (control: Element) => {
        const { x, y, width, height } = control.getBoundingClientRect();
        const top = document.elementFromPoint(x + width / 2, y + height / 2);
        return control instanceof SVGElement ? width > 0 : control.contains(top);
      };
      const controls = document.querySelectorAll<HTMLElement | SVGElement>(
        'button:enabled:not([tabindex="-1"]), [role=button]',
      );
      const next = [...controls].find(
        (control) => !labels.includes(`${prefix}${readLabel(control)}`) && isInReach(control),
      );
      if (next === undefined) return null;
      const found = readLabel(next);
      if (next instanceof HTMLElement) next.click();
      else next.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      return found;
    },
    { known, prefix: `${situation}: ` },
  );
  if (label !== null) pressed.add(`${situation}: ${label}`);
  return label;
}

export async function walkGame(
  { page, read, show }: BrowserTable,
  steps: readonly WalkStep[],
  onMoment: (moment: string) => Promise<void>,
): Promise<void> {
  const pressed = new Set<string>();
  const answers: Promise<unknown>[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST') answers.push(request.response());
  });
  const address = page.url();
  let revisionsPlayedByPresses = 0;
  const showStep = async (index: number) => {
    const { state } = steps[index] ?? {};
    if (state === undefined) throw new Error('The game is over');
    const log = steps
      .slice(Math.max(0, index - LATEST_RECORDS_SENT), index + 1)
      .map(({ record }) => record);
    await show(
      { ...state, revision: state.revision + revisionsPlayedByPresses },
      log.map((record) => ({ ...record, revision: record.revision + revisionsPlayedByPresses })),
    );
  };
  const pressAll = async (index: number, move: string) => {
    const situation = nameSituationWhereAControlAnswersAlike(read());
    const known = pressed.size;
    for (;;) {
      const shown = read().revision;
      const label = await pressNewControl(page, situation, pressed);
      if (label === null) break;
      await onMoment(`${move}, press ${label}`);
      await Promise.all(answers.splice(0));
      if (page.url() !== address) {
        await page.goBack();
        await page.locator('[data-board] svg').first().waitFor();
      }
      if (read().revision !== shown) {
        revisionsPlayedByPresses += read().revision + 1 - shown;
        await showStep(index);
        await onMoment(`${move}, take back ${label}`);
      }
    }
    if (pressed.size === known) return false;
    for (let layer = 0; layer < LAYERS_AN_ESCAPE_CLOSES; layer += 1) {
      await page.keyboard.press('Escape');
      await onMoment(`${move}, escape`);
    }
    return true;
  };
  for (const [index, { record }] of steps.entries()) {
    const move = `${record.revision} ${nameRecord(record)}`;
    await showStep(index);
    await onMoment(move);
    while (await pressAll(index, move));
  }
}
