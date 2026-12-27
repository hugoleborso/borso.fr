import type { CompetitionPhase } from '@domain/competition.types';
import { z } from 'zod';

const SCREEN_PARAMETER = 'ecran';
const VIEW_PARAMETER = 'vue';
const TASK_PARAMETER = 'tache';
const SUCCESS_PARAMETER = 'succes';
const BOARD_PARAMETER = 'tableau';
const BOARD_VERSION_PARAMETER = 'version';
const COMPONENT_PARAMETER = 'composant';

const ADDRESS_NAME_BY_SCREEN = {
  standings: 'classement',
  tasks: 'taches',
  declare: 'cest-fait',
  feed: 'fil',
  me: 'moi',
  assistant: 'assistant',
  boards: 'tableaux',
} as const;

export type ScreenName = keyof typeof ADDRESS_NAME_BY_SCREEN;

const SCREEN_NAMES = [
  'standings',
  'tasks',
  'declare',
  'feed',
  'me',
  'assistant',
  'boards',
] as const satisfies readonly ScreenName[];

const CONSENT_PARAMETERS = ['client_id', 'sig'] as const;

const HOME_SCREEN: ScreenName = 'standings';

export interface Place {
  readonly screen: ScreenName;
  readonly view: string | null;
  readonly taskId: string | null;
  readonly successId: string | null;
  readonly boardId: string | null;
  readonly boardVersion: string | null;
  readonly componentId: string | null;
}

// @FollowsBlueprint route-table
export function parsePlace(search: string): Place {
  const parameters = new URLSearchParams(search);
  const addressName = parameters.get(SCREEN_PARAMETER);
  const screen = SCREEN_NAMES.find((name) => ADDRESS_NAME_BY_SCREEN[name] === addressName);
  return {
    screen: screen ?? HOME_SCREEN,
    view: parameters.get(VIEW_PARAMETER),
    taskId: parameters.get(TASK_PARAMETER),
    successId: parameters.get(SUCCESS_PARAMETER),
    boardId: parameters.get(BOARD_PARAMETER),
    boardVersion: parameters.get(BOARD_VERSION_PARAMETER),
    componentId: parameters.get(COMPONENT_PARAMETER),
  };
}

export function isConsentQuery(search: string): boolean {
  const parameters = new URLSearchParams(search);
  return CONSENT_PARAMETERS.every((name) => parameters.has(name));
}

export function composePlaceAddress(place: Place): string {
  const parameters = new URLSearchParams({
    [SCREEN_PARAMETER]: ADDRESS_NAME_BY_SCREEN[place.screen],
  });
  const optionalParameters = [
    [VIEW_PARAMETER, place.view],
    [TASK_PARAMETER, place.taskId],
    [SUCCESS_PARAMETER, place.successId],
    [BOARD_PARAMETER, place.boardId],
    [BOARD_VERSION_PARAMETER, place.boardVersion],
    [COMPONENT_PARAMETER, place.componentId],
  ] as const;
  for (const [name, value] of optionalParameters) {
    if (value !== null) parameters.set(name, value);
  }
  return `/?${parameters.toString()}`;
}

const openedInPlaceSchema = z.object({ above: z.enum(SCREEN_NAMES) });

export function findScreenBelow(historyState: unknown): ScreenName | null {
  return openedInPlaceSchema.safeParse(historyState).data?.above ?? null;
}

export function openScreen(screen: ScreenName): Place {
  return {
    screen,
    view: null,
    taskId: null,
    successId: null,
    boardId: null,
    boardVersion: null,
    componentId: null,
  };
}

const TITLE_KEY_BY_SCREEN = {
  standings: 'screen.standings',
  tasks: 'screen.tasks',
  declare: 'screen.declare',
  feed: 'screen.feed',
  me: 'screen.me',
  assistant: 'screen.assistant',
  boards: 'screen.boards',
} as const satisfies Readonly<Record<ScreenName, string>>;

type ScreenTitleKey = (typeof TITLE_KEY_BY_SCREEN)[ScreenName] | 'screen.honours-board';

export function selectScreenTitleKey(screen: ScreenName, phase: CompetitionPhase): ScreenTitleKey {
  const isHonoursBoard = screen === 'standings' && phase === 'over';
  return isHonoursBoard ? 'screen.honours-board' : TITLE_KEY_BY_SCREEN[screen];
}

const RAIL_SCREENS = ['standings', 'tasks', 'declare', 'feed', 'me'] as const;

export type RailScreen = (typeof RAIL_SCREENS)[number];

export function selectRailScreens(phase: CompetitionPhase): readonly RailScreen[] {
  return RAIL_SCREENS.filter((screen) => screen !== 'declare' || phase !== 'over');
}

const RAIL_SCREEN_BY_SCREEN: Readonly<Record<ScreenName, RailScreen>> = {
  standings: 'standings',
  tasks: 'tasks',
  declare: 'declare',
  feed: 'feed',
  me: 'me',
  assistant: 'me',
  boards: 'standings',
};

export function selectRailScreen(screen: ScreenName): RailScreen {
  return RAIL_SCREEN_BY_SCREEN[screen];
}

const OPENED_FIELD_BY_LIST = { tasks: 'taskId', boards: 'boardId' } as const;

export type ListScreen = keyof typeof OPENED_FIELD_BY_LIST;

export function isOpenedMissing(
  place: Place,
  list: ListScreen,
  knownIds: readonly string[],
): boolean {
  const openedId = place[OPENED_FIELD_BY_LIST[list]];
  if (place.screen !== list || openedId === null) return false;
  return !knownIds.includes(openedId);
}
