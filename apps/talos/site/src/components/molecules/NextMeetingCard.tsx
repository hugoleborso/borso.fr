import type { JSX } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../atoms/Icon';

export interface NextMeetingCardProps {
  readonly time: string;
  readonly title: string;
  readonly othersLine: string | null;
  readonly href: string | null;
}

const CARD_CLASS_NAME =
  'flex items-center gap-3 px-3.5 py-3 rounded-md border border-line bg-surface text-ink no-underline';

function MeetingLines({
  time,
  title,
  othersLine,
}: Omit<NextMeetingCardProps, 'href'>): JSX.Element {
  return (
    <span className="flex flex-col gap-1 min-w-0 flex-1">
      <span className="font-mono text-(length:--text-focus) leading-(--text-focus--line-height) font-bold tabular-nums">
        {time}
      </span>
      <span className="text-body-sm font-semibold truncate" title={title}>
        {title}
      </span>
      {othersLine === null ? null : (
        <span className="text-caption text-ink-muted">{othersLine}</span>
      )}
    </span>
  );
}

// @FollowsBlueprint molecule-presentational
export function NextMeetingCard({
  time,
  title,
  othersLine,
  href,
}: NextMeetingCardProps): JSX.Element {
  return href === null ? (
    <div className={CARD_CLASS_NAME}>
      <MeetingLines time={time} title={title} othersLine={othersLine} />
    </div>
  ) : (
    <Link to={href} className={CARD_CLASS_NAME}>
      <MeetingLines time={time} title={title} othersLine={othersLine} />
      <Icon name="chevron" size={22} className="text-patina" />
    </Link>
  );
}
