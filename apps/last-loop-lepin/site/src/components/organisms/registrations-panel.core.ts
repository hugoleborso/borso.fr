import type { AdminRegistrationAction } from '../../lib/queries/registration.queries';
import type {
  AdminRegistrationRowDto,
  RegistrationKindDto,
  SeatStatusDto,
} from '../../lib/race.types';

const NO_ACTIONS: readonly AdminRegistrationAction[] = [];

const ACTIONS_BY_STATUS: Readonly<
  Record<SeatStatusDto, (row: AdminRegistrationRowDto) => readonly AdminRegistrationAction[]>
> = {
  waitlisted: () => ['withdrawn'],
  holding: () => ['paid', 'withdrawn'],
  confirmed: () => ['refunded'],
  expired: (row) => (row.transferDeclaredAt === null ? NO_ACTIONS : ['refunded']),
  withdrawn: (row) => (row.paymentStatus === 'paid' ? ['refunded'] : NO_ACTIONS),
  refunded: () => NO_ACTIONS,
};

// @FollowsBlueprint core-view-intent
export function listRowActions(row: AdminRegistrationRowDto): readonly AdminRegistrationAction[] {
  return ACTIONS_BY_STATUS[row.status](row);
}

const KIND_ORDER: Readonly<Record<RegistrationKindDto, number>> = { solo: 0, relay: 1 };
const UNRANKED_LAST = Number.MAX_SAFE_INTEGER;

function compareRows(left: AdminRegistrationRowDto, right: AdminRegistrationRowDto): number {
  const byKind = KIND_ORDER[left.kind] - KIND_ORDER[right.kind];
  if (byKind !== 0) return byKind;
  const byRank = (left.rank ?? UNRANKED_LAST) - (right.rank ?? UNRANKED_LAST);
  if (byRank !== 0) return byRank;
  return left.requestedAt.localeCompare(right.requestedAt);
}

export function sortRegistrationRows(
  rows: readonly AdminRegistrationRowDto[],
): readonly AdminRegistrationRowDto[] {
  return [...rows].sort(compareRows);
}

export interface RegistrationCounts {
  readonly confirmed: number;
  readonly holding: number;
  readonly waitlisted: number;
  readonly declared: number;
}

export function countRegistrations(rows: readonly AdminRegistrationRowDto[]): RegistrationCounts {
  return {
    confirmed: rows.filter((row) => row.status === 'confirmed').length,
    holding: rows.filter((row) => row.status === 'holding').length,
    waitlisted: rows.filter((row) => row.status === 'waitlisted').length,
    declared: rows.filter((row) => row.status === 'holding' && row.transferDeclaredAt !== null)
      .length,
  };
}

export type RegistrationActionLabelKey =
  | 'admin.registrations.action.paid'
  | 'admin.registrations.action.refunded'
  | 'admin.registrations.action.withdrawn';

const LABEL_KEY_BY_ACTION: Readonly<Record<AdminRegistrationAction, RegistrationActionLabelKey>> = {
  paid: 'admin.registrations.action.paid',
  refunded: 'admin.registrations.action.refunded',
  withdrawn: 'admin.registrations.action.withdrawn',
};

// @FollowsBlueprint core-label-key
export function selectActionLabelKey(action: AdminRegistrationAction): RegistrationActionLabelKey {
  return LABEL_KEY_BY_ACTION[action];
}

export function isActionDestructive(action: AdminRegistrationAction): boolean {
  return action !== 'paid';
}

export function selectActionVariant(action: AdminRegistrationAction): 'danger' | 'primary' {
  if (isActionDestructive(action)) return 'danger';
  return 'primary';
}

const NO_RANK_LABEL = '—';

export function formatRankLabel(rank: number | null): string {
  if (rank === null) return NO_RANK_LABEL;
  return `#${rank}`;
}

export type ActionConfirmKey =
  | 'admin.registrations.confirm'
  | 'admin.registrations.confirm-unclaimed';

// @FollowsBlueprint core-label-key
export function selectActionConfirmKey(
  row: Pick<AdminRegistrationRowDto, 'displayName'>,
): ActionConfirmKey {
  return row.displayName === ''
    ? 'admin.registrations.confirm-unclaimed'
    : 'admin.registrations.confirm';
}

export function selectRowDisplayName(
  row: Pick<AdminRegistrationRowDto, 'displayName'>,
  unclaimedLabel: string,
): string {
  return row.displayName === '' ? unclaimedLabel : row.displayName;
}
