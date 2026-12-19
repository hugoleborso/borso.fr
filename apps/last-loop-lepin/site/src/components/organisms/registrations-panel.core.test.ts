import { describe, expect, it } from 'vitest';
import type { AdminRegistrationRowDto } from '../../lib/race.types';
import {
  countRegistrations,
  formatRankLabel,
  isActionDestructive,
  listRowActions,
  selectActionLabelKey,
  selectActionVariant,
  sortRegistrationRows,
  selectActionConfirmKey,
  selectRowDisplayName,
} from './registrations-panel.core';

function buildRow(overrides: Partial<AdminRegistrationRowDto> = {}): AdminRegistrationRowDto {
  return {
    requestId: 'request-1',
    kind: 'solo',
    status: 'holding',
    rank: 1,
    requestedAt: '2027-01-17T11:00:00.100Z',
    deadline: '2027-01-20T11:00:00.100Z',
    displayName: 'Camille Exemple',
    email: 'camille@example.test',
    usesPassword: false,
    teamName: null,
    teamCompleteness: null,
    paymentReference: '3L-7K2Q',
    paymentStatus: 'unpaid',
    transferDeclaredAt: null,
    paidAt: null,
    refundedAt: null,
    hasSignedWaiver: false,
    bibLabel: null,
    ...overrides,
  };
}

// @FollowsBlueprint test-pure-unit
describe('listRowActions', () => {
  it('lets the organisers mark a holder paid or withdraw them', () => {
    expect(listRowActions(buildRow())).toEqual(['paid', 'withdrawn']);
  });

  it('lets them withdraw a waitlisted runner and refund a confirmed one', () => {
    expect(listRowActions(buildRow({ status: 'waitlisted' }))).toEqual(['withdrawn']);
    expect(listRowActions(buildRow({ status: 'confirmed' }))).toEqual(['refunded']);
  });

  it('offers a refund on an expired seat only when the runner said the transfer was sent', () => {
    expect(listRowActions(buildRow({ status: 'expired' }))).toEqual([]);
    expect(
      listRowActions(
        buildRow({ status: 'expired', transferDeclaredAt: '2027-01-20T10:00:00.000Z' }),
      ),
    ).toEqual(['refunded']);
  });

  it('offers a refund on a withdrawal only once it was paid', () => {
    expect(listRowActions(buildRow({ status: 'withdrawn' }))).toEqual([]);
    expect(listRowActions(buildRow({ status: 'withdrawn', paymentStatus: 'paid' }))).toEqual([
      'refunded',
    ]);
  });

  it('offers nothing once refunded', () => {
    expect(listRowActions(buildRow({ status: 'refunded' }))).toEqual([]);
  });
});

describe('sortRegistrationRows', () => {
  it('lists solo before relay, then by rank, unranked last, then by click time', () => {
    const relay = buildRow({ requestId: 'relay', kind: 'relay', rank: 1 });
    const second = buildRow({ requestId: 'second', rank: 2 });
    const first = buildRow({ requestId: 'first', rank: 1 });
    const unrankedEarly = buildRow({
      requestId: 'unranked-early',
      rank: null,
      requestedAt: '2027-01-17T11:00:00.000Z',
    });
    const unrankedLate = buildRow({
      requestId: 'unranked-late',
      rank: null,
      requestedAt: '2027-01-17T11:00:01.000Z',
    });
    expect(
      sortRegistrationRows([relay, unrankedLate, second, unrankedEarly, first]).map(
        (row) => row.requestId,
      ),
    ).toEqual(['first', 'second', 'unranked-early', 'unranked-late', 'relay']);
  });
});

describe('countRegistrations', () => {
  it('counts confirmed, holding, waitlisted and the declared transfers to check', () => {
    expect(
      countRegistrations([
        buildRow({ status: 'confirmed' }),
        buildRow(),
        buildRow({ transferDeclaredAt: '2027-01-18T08:00:00.000Z' }),
        buildRow({ status: 'waitlisted' }),
        buildRow({ status: 'expired', transferDeclaredAt: '2027-01-18T08:00:00.000Z' }),
        buildRow({ transferDeclaredAt: '2027-01-19T08:00:00.000Z' }),
        buildRow({ status: 'waitlisted' }),
      ]),
    ).toEqual({ confirmed: 1, holding: 3, waitlisted: 2, declared: 2 });
  });
});

describe('selectActionLabelKey', () => {
  it('names each action', () => {
    expect(selectActionLabelKey('paid')).toBe('admin.registrations.action.paid');
    expect(selectActionLabelKey('refunded')).toBe('admin.registrations.action.refunded');
    expect(selectActionLabelKey('withdrawn')).toBe('admin.registrations.action.withdrawn');
  });
});

describe('isActionDestructive', () => {
  it('asks a confirmation for a refund or a withdrawal, not for a payment', () => {
    expect(isActionDestructive('paid')).toBe(false);
    expect(isActionDestructive('refunded')).toBe(true);
    expect(isActionDestructive('withdrawn')).toBe(true);
  });
});

describe('selectActionVariant', () => {
  it('paints a payment as the main action and the others as dangerous', () => {
    expect(selectActionVariant('paid')).toBe('primary');
    expect(selectActionVariant('withdrawn')).toBe('danger');
  });
});

describe('formatRankLabel', () => {
  it('shows the rank, or a dash for a request outside the ranking', () => {
    expect(formatRankLabel(3)).toBe('#3');
    expect(formatRankLabel(null)).toBe('—');
  });
});

describe('selectRowDisplayName', () => {
  it('names the runner, and labels a click no account has claimed yet', () => {
    expect(selectRowDisplayName({ displayName: 'Camille' }, 'No account yet')).toBe('Camille');
    expect(selectRowDisplayName({ displayName: '' }, 'No account yet')).toBe('No account yet');
  });
});

describe('selectActionConfirmKey', () => {
  it('names the runner in the confirmation, and words it for a click with no account yet', () => {
    expect(selectActionConfirmKey({ displayName: 'Camille' })).toBe('admin.registrations.confirm');
    expect(selectActionConfirmKey({ displayName: '' })).toBe(
      'admin.registrations.confirm-unclaimed',
    );
  });
});
