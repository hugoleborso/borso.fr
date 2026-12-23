import type { StandingsRecord } from '../../lib/queries/standings.queries';

type RecordKind = StandingsRecord['kind'];

const FRENCH = 'fr';

const valueFormat = new Intl.NumberFormat(FRENCH, { maximumFractionDigits: 1 });

const LABEL_KEY_BY_KIND = {
  'most-done-task': 'standings.record.most-done-task',
  'rarest-task': 'standings.record.rarest-task',
  'best-ratio-task': 'standings.record.best-ratio-task',
  'longest-streak': 'standings.record.longest-streak',
  'most-varied-member': 'standings.record.most-varied-member',
  'biggest-day': 'standings.record.biggest-day',
} as const satisfies Readonly<Record<RecordKind, string>>;

const PREFIX_BY_KIND: Readonly<Record<RecordKind, string>> = {
  'most-done-task': '×',
  'rarest-task': '×',
  'best-ratio-task': '',
  'longest-streak': '',
  'most-varied-member': '',
  'biggest-day': '',
};

// @FollowsBlueprint core-view-projection
export function formatRecordValue(record: Pick<StandingsRecord, 'kind' | 'value'>): string {
  return `${PREFIX_BY_KIND[record.kind]}${valueFormat.format(record.value)}`;
}

export function selectRecordLabelKey(kind: RecordKind): (typeof LABEL_KEY_BY_KIND)[RecordKind] {
  return LABEL_KEY_BY_KIND[kind];
}
