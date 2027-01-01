import type { BoardContent } from '@domain/board.types';
import type { CompetitionPhase } from '@domain/competition.types';
import type { Board } from '../../lib/queries/boards.queries';
import { selectListedFace } from './board-list.core';

const VERSIONS = ['published', 'waiting', 'draft'] as const;

export type BoardVersion = (typeof VERSIONS)[number];

const ADDRESS_NAME_BY_VERSION = {
  published: 'publie',
  waiting: 'attente',
  draft: 'brouillon',
} as const satisfies Readonly<Record<BoardVersion, string>>;

const LABEL_KEY_BY_VERSION = {
  published: 'boards.version.published',
  waiting: 'boards.version.waiting',
  draft: 'boards.version.draft',
} as const satisfies Readonly<Record<BoardVersion, string>>;

const VERSION_BY_LISTED_STATE = {
  waiting: 'waiting',
  refused: 'draft',
  published: 'published',
  draft: 'draft',
} as const satisfies Readonly<Record<ReturnType<typeof selectListedFace>['state'], BoardVersion>>;

export interface OpenedBoard {
  readonly id: string;
  readonly authorPseudo: string;
  readonly version: BoardVersion;
  readonly content: BoardContent;
  readonly versions: readonly BoardVersion[];
  readonly published: BoardContent | null;
  readonly waiting: Board['waiting'];
}

export function canCompose({ version }: OpenedBoard, phase: CompetitionPhase): boolean {
  return version === 'draft' && phase !== 'over';
}

export function getVersionAddressName(version: BoardVersion): string {
  return ADDRESS_NAME_BY_VERSION[version];
}

export interface VersionTab {
  readonly value: BoardVersion;
  readonly labelKey: (typeof LABEL_KEY_BY_VERSION)[BoardVersion];
}

export function listVersionTabs(versions: readonly BoardVersion[]): readonly VersionTab[] {
  if (versions.length <= 1) return [];
  return versions.map((value) => ({ value, labelKey: LABEL_KEY_BY_VERSION[value] }));
}

// @FollowsBlueprint core-view-projection
export function findOpenedBoard(
  boards: readonly Board[],
  boardId: string | null,
  addressName: string | null,
): OpenedBoard | null {
  const board = boards.find(({ id }) => id === boardId);
  if (board === undefined) return null;
  const contentByVersion = {
    published: board.published,
    waiting: board.waiting?.content ?? null,
    draft: board.draft,
  } as const satisfies Readonly<Record<BoardVersion, BoardContent | null>>;
  const versions = VERSIONS.filter((version) => contentByVersion[version] !== null);
  const version =
    versions.find((known) => ADDRESS_NAME_BY_VERSION[known] === addressName) ??
    VERSION_BY_LISTED_STATE[selectListedFace(board).state];
  const content = contentByVersion[version];
  if (content === null) return null;
  return {
    id: board.id,
    authorPseudo: board.author.pseudo,
    version,
    content,
    versions,
    published: board.published,
    waiting: board.waiting,
  };
}

export interface BoardsPlace {
  readonly boardId: string | null;
  readonly boardVersion: string | null;
}

export type ShownBoard = Pick<OpenedBoard, 'id' | 'version'>;

export interface OpenedBoardView {
  readonly opened: OpenedBoard | null;
  readonly hasMoved: boolean;
}

export function followOpenedBoard(
  boards: readonly Board[],
  { boardId, boardVersion }: BoardsPlace,
  lastShown: ShownBoard | null,
): OpenedBoardView {
  const askedVersion =
    lastShown?.id === boardId ? getVersionAddressName(lastShown.version) : boardVersion;
  const opened = findOpenedBoard(boards, boardId, askedVersion);
  return {
    opened,
    hasMoved: opened?.id !== lastShown?.id || opened?.version !== lastShown?.version,
  };
}
