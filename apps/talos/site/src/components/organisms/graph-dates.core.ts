import type { ParseKeys, TOptions } from 'i18next';
import { formatMonth, formatShortDayWithYear } from '../../lib/calendar-day.utils';

export type Translate = (key: ParseKeys, values?: TOptions) => string;

export interface PartialDate {
  readonly year: string;
  readonly month: string | null;
  readonly day: string | null;
  readonly isApproximate: boolean;
}

export type DateLineKind = 'since' | 'span' | 'until';

export interface DateLine {
  readonly kind: DateLineKind;
  readonly since: PartialDate | null;
  readonly until: PartialDate | null;
}

export interface DatedRelation {
  readonly since?: string;
  readonly until?: string;
  readonly isClosed: boolean;
}

const PARTIAL_DATE_PATTERN = /^(~*)(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/;
const FIRST_DAY = '01';

// @FollowsBlueprint core-parse-untrusted
export function readPartialDate(raw: string | undefined): PartialDate | null {
  const match = PARTIAL_DATE_PATTERN.exec(raw ?? '');
  if (match === null) return null;
  const [, approximation = '', year = '', month, day] = match;
  return {
    year,
    month: month ?? null,
    day: month === undefined ? null : (day ?? null),
    isApproximate: approximation !== '',
  };
}

export function selectDateLine(relation: DatedRelation): DateLine | null {
  const since = readPartialDate(relation.since);
  const until = relation.isClosed ? readPartialDate(relation.until) : null;
  if (until !== null) return { kind: since === null ? 'until' : 'span', since, until };
  if (since === null) return null;
  return { kind: 'since', since, until: null };
}

export function formatPartialDate(date: PartialDate, locale: string): string {
  if (date.month === null) return date.year;
  if (date.day === null) return formatMonth(`${date.year}-${date.month}-${FIRST_DAY}`, locale);
  return formatShortDayWithYear(`${date.year}-${date.month}-${date.day}`, locale);
}

function describePartialDate(
  date: PartialDate | null,
  translate: Translate,
  locale: string,
): string {
  if (date === null) return '';
  const written = formatPartialDate(date, locale);
  return date.isApproximate ? translate('graph.date.approximate', { date: written }) : written;
}

const DATE_LINE_KEY: Readonly<Record<DateLineKind, ParseKeys>> = {
  since: 'graph.date.since',
  span: 'graph.date.span',
  until: 'graph.date.until',
};

export function describeDateLine(
  line: DateLine | null,
  translate: Translate,
  locale: string,
): string {
  if (line === null) return '';
  return translate(DATE_LINE_KEY[line.kind], {
    since: describePartialDate(line.since, translate, locale),
    until: describePartialDate(line.until, translate, locale),
  });
}
