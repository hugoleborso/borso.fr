import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { initialsAvatar } from '../../lib/initials.utils';
import { selectLabel } from '../../lib/label.utils';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import { listPresent } from '../../lib/optional.utils';
import type { TeamDto } from '../../lib/race.types';
import { composeTeamJoinPath } from '../../routes/route.core';
import { Show } from '../atoms/Show';
import { ShrinkingGap } from '../atoms/ShrinkingGap';
import { CopyRow } from '../molecules/CopyRow';
import { ShareLinkButton } from '../molecules/ShareLinkButton';

const WAIVER_CHIP_CLASS_BY_STATE = {
  signed: 'bg-forest text-paper',
  missing: 'border border-ink text-ink',
} as const;

const NAME_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'short:text-[13px]',
  long: 'font-display text-[11px]',
};

interface TeamRosterProps {
  readonly team: TeamDto;
  readonly bibLabel: string | null;
  readonly origin: string;
}

// @FollowsBlueprint organism-presentational
export function TeamRoster({ team, bibLabel, origin }: TeamRosterProps) {
  const { t } = useTranslation();
  const joinUrl = `${origin}${composeTeamJoinPath(team.code)}`;
  const freeSlots = Math.max(0, team.completeness.size - team.members.length);

  return (
    <section className="flex min-h-0 flex-col gap-3">
      <div className="flex min-h-0 flex-col border-2 border-ink">
        <ul
          aria-label={team.name}
          // eslint-disable-next-line borso/no-vertical-scroll-container -- The roster is the one list of this screen, above a count and a link that stay.
          className="m-0 min-h-0 list-none overflow-y-auto p-0"
        >
          {team.members.map((member) => (
            <li
              key={member.slotIndex}
              className="flex min-h-14 short:min-h-9 items-center gap-2.5 border-b border-line px-3 py-1 short:gap-1.5 short:px-2 short:py-0.5 last:border-b-0"
            >
              <span className="flex h-9 w-9 short:h-7 short:w-7 shrink-0 items-center justify-center rounded-full bg-forest font-display text-[15px] font-black uppercase text-paper">
                {initialsAvatar(member.displayName).initials}
              </span>
              <span
                className={clsx(
                  'min-w-0 flex-1 break-words font-semibold leading-tight',
                  NAME_CLASS_BY_SIZE[selectNameSize(member.displayName)],
                )}
              >
                {member.displayName}
              </span>
              <span className="shrink-0 font-mono text-[11px] uppercase text-ink-3">
                {t(selectLabel(member.isCaptain, 'team.captain', 'team.member'))}
              </span>
              <span
                className={clsx(
                  'shrink-0 px-1 py-0.5 font-mono text-[11px] font-semibold uppercase',
                  WAIVER_CHIP_CLASS_BY_STATE[
                    selectLabel(member.hasSignedWaiver, 'signed', 'missing')
                  ],
                )}
              >
                {t(selectLabel(member.hasSignedWaiver, 'team.signed', 'team.not-signed'))}
              </span>
            </li>
          ))}
          {Array.from({ length: freeSlots }, (_unused, index) => (
            <li
              key={`free-${index}`}
              className="flex min-h-14 short:min-h-9 items-center gap-2.5 border-b border-line px-3 short:gap-1.5 short:px-2 text-ink-3 last:border-b-0"
            >
              <span
                aria-hidden="true"
                className="flex h-9 w-9 short:h-7 short:w-7 shrink-0 items-center justify-center rounded-full bg-line font-display text-[15px] font-black text-paper"
              >
                +
              </span>
              <span className="min-w-0 flex-1 font-semibold">{t('team.free-slot')}</span>
              <span className="bg-line px-1 py-0.5 font-mono text-[11px] font-semibold uppercase text-ink">
                {t('team.free-slot-link')}
              </span>
            </li>
          ))}
        </ul>
        <p className="m-0 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-line bg-sky px-3 py-2 short:py-px font-mono text-[12px] uppercase">
          <span>
            {t('team.completeness', {
              signed: team.completeness.signedCount,
              count: team.completeness.memberCount,
              size: team.completeness.size,
            })}
          </span>
          {listPresent(bibLabel).map((label) => (
            <span key="bib">{t('team.bib', { bib: label })}</span>
          ))}
        </p>
      </div>
      <Show when={freeSlots > 0}>
        <ShrinkingGap />
        <CopyRow label={t('team.join-link')} value={joinUrl} />
        <ShrinkingGap />
        <ShareLinkButton title={team.name} url={joinUrl} />
      </Show>
    </section>
  );
}
