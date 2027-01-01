import { digestTrack } from '@domain/track-digest.core';
import { DEFAULT_INTERVAL_MINUTES } from '@domain/edition-limits.core';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api-error';
import type { RaceEditionDto } from '../../lib/race.types';
import {
  describeEditionActions,
  buildCreateEditionPayload,
  buildCreateFormDefaults,
  buildEditFormDefaults,
  buildReplaceEditionPayload,
  editionFormValuesSchema,
  type EditionFormValues,
  moveEndsAtWithStartsAt,
  readIntervalMinutes,
  readRefusedEdition,
  selectCreateFormTitleKey,
  selectEditableEdition,
  selectNextTransition,
  selectScheduleErrorKey,
  selectStartedEdition,
  takeSavedEdition,
} from './edition-form.core';

const VALUES: EditionFormValues = {
  slug: 'lepin-2027',
  displayName: 'Last Loop Lépin 2027',
  startsAt: '2027-06-12T06:00',
  endsAt: '2027-06-12T22:00',
  intervalMinutes: '60',
};

function buildEdition(overrides: Partial<RaceEditionDto> = {}): RaceEditionDto {
  return {
    slug: 'lepin-2026',
    displayName: 'Last Loop Lépin 2026',
    startsAt: '2026-06-13T04:00:00.000Z',
    endsAt: '2026-06-13T20:00:00.000Z',
    sunriseAt: '2026-06-13T03:45:00.000Z',
    sunsetAt: '2026-06-13T19:45:00.000Z',
    intervalMinutes: 45,
    status: 'setup',
    gpx: {
      distanceMeters: 5_800,
      elevationGainMeters: 250,
      trackJson: { points: [] },
      startLatLng: { lat: 45.55, lng: 5.78 },
    },
    ...overrides,
  };
}

// @FollowsBlueprint test-pure-unit
describe('editionFormValuesSchema', () => {
  it('accepts a well formed edition', () => {
    expect(editionFormValuesSchema.safeParse(VALUES).success).toBe(true);
  });

  it('rejects a slug with an uppercase letter', () => {
    expect(editionFormValuesSchema.safeParse({ ...VALUES, slug: 'Lepin-2027' }).success).toBe(
      false,
    );
  });

  it('rejects a slug shorter than three characters', () => {
    expect(editionFormValuesSchema.safeParse({ ...VALUES, slug: 'ab' }).success).toBe(false);
  });

  it('rejects an empty display name', () => {
    expect(editionFormValuesSchema.safeParse({ ...VALUES, displayName: '' }).success).toBe(false);
  });

  it('rejects an empty start', () => {
    expect(editionFormValuesSchema.safeParse({ ...VALUES, startsAt: '' }).success).toBe(false);
  });

  it('rejects an empty end', () => {
    expect(editionFormValuesSchema.safeParse({ ...VALUES, endsAt: '' }).success).toBe(false);
  });

  it('rejects an end before the start, on the end field', () => {
    const invertedSchedule = editionFormValuesSchema.safeParse({
      ...VALUES,
      endsAt: '2026-12-15T22:00',
    });
    expect(invertedSchedule.error?.issues.map((issue) => issue.path)).toEqual([['endsAt']]);
  });

  it('rejects an interval of zero minutes', () => {
    expect(editionFormValuesSchema.safeParse({ ...VALUES, intervalMinutes: '0' }).success).toBe(
      false,
    );
  });

  it('accepts an interval of exactly one minute', () => {
    expect(editionFormValuesSchema.safeParse({ ...VALUES, intervalMinutes: '1' }).success).toBe(
      true,
    );
  });

  it('accepts an interval of exactly four hours', () => {
    expect(editionFormValuesSchema.safeParse({ ...VALUES, intervalMinutes: '240' }).success).toBe(
      true,
    );
  });

  it('rejects an interval above four hours', () => {
    expect(editionFormValuesSchema.safeParse({ ...VALUES, intervalMinutes: '241' }).success).toBe(
      false,
    );
  });
});

describe('readIntervalMinutes', () => {
  it('parses a numeric entry', () => {
    expect(readIntervalMinutes('45')).toBe(45);
  });

  it('falls back to the default for an unparsable entry', () => {
    expect(readIntervalMinutes('')).toBe(DEFAULT_INTERVAL_MINUTES);
  });
});

describe('buildCreateEditionPayload', () => {
  it('carries the slug and the GPX and turns the schedule into timestamps', () => {
    const body = buildCreateEditionPayload(VALUES, '<gpx/>');
    expect(body.slug).toBe('lepin-2027');
    expect(body.gpxXml).toBe('<gpx/>');
    expect(body.intervalMinutes).toBe(60);
    expect(body.startsAt).toBe(new Date('2027-06-12T06:00').toISOString());
  });
});

describe('buildReplaceEditionPayload', () => {
  const EDITED = { ...buildEditFormDefaults(buildEdition()), displayName: 'Renamed' };

  it('sends what was typed beside what the form opened with, its track included', () => {
    const schedule = {
      startsAt: '2026-06-13T04:00:00.000Z',
      endsAt: '2026-06-13T20:00:00.000Z',
      intervalMinutes: 45,
    };
    expect(buildReplaceEditionPayload('lepin-2026', EDITED, null)).toEqual({
      slug: 'lepin-2026',
      displayName: 'Renamed',
      ...schedule,
      seen: {
        displayName: 'Last Loop Lépin 2026',
        ...schedule,
        trackDigest: digestTrack(buildEdition().gpx),
      },
    });
  });

  it('omits the GPX when the operator picked no file', () => {
    const body = buildReplaceEditionPayload('lepin-2026', EDITED, null);
    expect(body.gpxXml).toBeUndefined();
    expect(body.slug).toBe('lepin-2026');
  });

  it('includes the GPX when the operator picked one', () => {
    const body = buildReplaceEditionPayload('lepin-2026', EDITED, '<gpx/>');
    expect(body.gpxXml).toBe('<gpx/>');
  });
});

describe('buildEditFormDefaults', () => {
  it('reads every field off the edition being edited', () => {
    const defaults = buildEditFormDefaults(buildEdition());
    expect(defaults.slug).toBe('lepin-2026');
    expect(defaults.displayName).toBe('Last Loop Lépin 2026');
    expect(defaults.intervalMinutes).toBe('45');
    expect(defaults.startsAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  });
});

describe('takeSavedEdition', () => {
  it('keeps what was typed, takes the rest from the saved edition, and has now seen it', () => {
    const opened = buildEditFormDefaults(buildEdition());
    const saved = buildEdition({
      displayName: 'Other name',
      intervalMinutes: 30,
      gpx: { ...buildEdition().gpx, distanceMeters: 6_600 },
    });
    const seen = buildEditFormDefaults(saved).seen;
    expect(takeSavedEdition({ ...opened, displayName: 'Typed' }, opened.seen, saved)).toEqual({
      ...seen,
      displayName: 'Typed',
      seen,
    });
  });
});

describe('readRefusedEdition', () => {
  it('reads the saved edition a refusal carries, and nothing off any other failure', () => {
    const current = buildEdition();
    expect(readRefusedEdition(new ApiError(409, { current }))?.displayName).toBe(
      'Last Loop Lépin 2026',
    );
    expect(readRefusedEdition(new ApiError(409, { error: 'edition-already-started' }))).toBeNull();
    expect(
      readRefusedEdition(Object.assign(new TypeError('Failed to fetch'), { body: { current } })),
    ).toBeNull();
  });
});

describe('buildCreateFormDefaults', () => {
  it('suggests the first slug when there is no edition to draw from', () => {
    const defaults = buildCreateFormDefaults(null, new Date(2026, 5, 13));
    expect(defaults.slug).toBe('lepin-2026');
    expect(defaults.intervalMinutes).toBe('60');
  });

  it('suggests next year when an edition already exists', () => {
    const defaults = buildCreateFormDefaults(buildEdition(), new Date(2026, 5, 13));
    expect(defaults.slug).toBe('lepin-2027');
  });
});

describe('selectNextTransition', () => {
  it('starts an edition still in setup', () => {
    expect(selectNextTransition(buildEdition())).toBe('live');
  });

  it('ends a live edition', () => {
    expect(selectNextTransition(buildEdition({ status: 'live' }))).toBe('finished');
  });

  it('reopens a finished edition', () => {
    expect(selectNextTransition(buildEdition({ status: 'finished' }))).toBe('setup');
  });
});

describe('selectEditableEdition', () => {
  it('returns nothing when there is no edition', () => {
    expect(selectEditableEdition(null)).toBeNull();
  });

  it('returns the edition while it is still in setup', () => {
    expect(selectEditableEdition(buildEdition())?.slug).toBe('lepin-2026');
  });

  it('returns nothing once the edition has started', () => {
    expect(selectEditableEdition(buildEdition({ status: 'live' }))).toBeNull();
  });
});

describe('selectStartedEdition', () => {
  it('returns nothing when there is no edition', () => {
    expect(selectStartedEdition(null)).toBeNull();
  });

  it('returns nothing while the edition is still in setup', () => {
    expect(selectStartedEdition(buildEdition())).toBeNull();
  });

  it('returns the edition once it has started', () => {
    expect(selectStartedEdition(buildEdition({ status: 'live' }))?.slug).toBe('lepin-2026');
  });
});

describe('selectCreateFormTitleKey', () => {
  it('offers the first edition when there is none', () => {
    expect(selectCreateFormTitleKey(null)).toBe('admin.setup.create-title');
  });

  it('offers another edition when one already exists', () => {
    expect(selectCreateFormTitleKey(buildEdition())).toBe('admin.setup.create-another-title');
  });
});

describe('selectScheduleErrorKey', () => {
  it('says nothing about a schedule that ends after it starts, overnight included', () => {
    expect(selectScheduleErrorKey('2027-05-15T05:00', '2027-05-15T20:00')).toBeNull();
    expect(selectScheduleErrorKey('2027-05-15T20:00', '2027-05-16T12:00')).toBeNull();
  });

  it('names an end at or before the start', () => {
    expect(selectScheduleErrorKey('2027-05-15T05:00', '2026-12-15T22:00')).toBe(
      'admin.setup.ends-before-start',
    );
    expect(selectScheduleErrorKey('2027-05-15T05:00', '2027-05-15T05:00')).toBe(
      'admin.setup.ends-before-start',
    );
  });

  it('leaves an empty or half typed field to the required check', () => {
    expect(selectScheduleErrorKey('', '2026-12-15T22:00')).toBeNull();
    expect(selectScheduleErrorKey('2027-05-15T05:00', '')).toBeNull();
  });
});

describe('moveEndsAtWithStartsAt', () => {
  it('keeps the race length when the start moves to another day', () => {
    expect(
      moveEndsAtWithStartsAt(
        { startsAt: '2026-12-15T06:00', endsAt: '2026-12-15T22:00' },
        '2027-05-15T05:00',
      ),
    ).toBe('2027-05-15T21:00');
  });

  it('keeps an overnight race overnight', () => {
    expect(
      moveEndsAtWithStartsAt(
        { startsAt: '2027-05-15T20:00', endsAt: '2027-05-16T12:00' },
        '2027-05-22T20:00',
      ),
    ).toBe('2027-05-23T12:00');
  });

  it('follows a year still being typed and lands on the typed year', () => {
    const anchor = { startsAt: '2026-12-15T06:00', endsAt: '2026-12-15T22:00' };
    expect(moveEndsAtWithStartsAt(anchor, '0002-12-15T06:00')).toBe('0002-12-15T22:00');
    expect(moveEndsAtWithStartsAt(anchor, '2027-12-15T06:00')).toBe('2027-12-15T22:00');
  });

  it('leaves the end alone while the schedule is inverted or a field is empty', () => {
    expect(
      moveEndsAtWithStartsAt(
        { startsAt: '2027-05-15T05:00', endsAt: '2026-12-15T22:00' },
        '2027-05-16T05:00',
      ),
    ).toBe('2026-12-15T22:00');
    expect(
      moveEndsAtWithStartsAt({ startsAt: '', endsAt: '2026-12-15T22:00' }, '2027-05-15T05:00'),
    ).toBe('2026-12-15T22:00');
    expect(
      moveEndsAtWithStartsAt({ startsAt: '2026-12-15T06:00', endsAt: '' }, '2027-05-15T05:00'),
    ).toBe('');
    expect(
      moveEndsAtWithStartsAt({ startsAt: '2026-12-15T06:00', endsAt: '2026-12-15T22:00' }, ''),
    ).toBe('2026-12-15T22:00');
  });
});

describe('describeEditionActions', () => {
  const AT_REST = {
    isAnyBeingWritten: false,
    isSaving: false,
    isStarting: false,
    isDeleting: false,
  };

  it('frees every button at rest', () => {
    expect(describeEditionActions(AT_REST)).toEqual({
      isBusy: false,
      saveKey: 'admin.setup.update-action',
      startKey: 'admin.setup.start-action',
      deleteKey: 'admin.setup.delete',
    });
  });

  it('holds the buttons while the form is saved, or while any write of the edition leaves', () => {
    expect(describeEditionActions({ ...AT_REST, isSaving: true })).toMatchObject({
      isBusy: true,
      saveKey: 'admin.setup.updating',
    });
    expect(describeEditionActions({ ...AT_REST, isAnyBeingWritten: true }).isBusy).toBe(true);
  });

  it('names the start and the deletion while each one leaves', () => {
    const writes = { ...AT_REST, isStarting: true, isDeleting: true };
    expect(describeEditionActions(writes)).toMatchObject({
      startKey: 'admin.setup.starting',
      deleteKey: 'admin.setup.deleting',
    });
  });
});
