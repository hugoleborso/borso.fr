/** @Feature sessions */

import { type Sends, WaitOfRow } from '@borso/shared/query-cache/row-mutation';
import { findKnown, indexRows } from '../../lib/found-row.utils';
import { type GearHolding, nextGearHoldingAfterTap } from '@domain/gear-status.core';
import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatSessionDate } from '../../lib/formatters.utils';
import type { GearChecklist, GearItemRecord } from '../../lib/queries/gear-items.queries';
import type { ListedMember } from '../../lib/queries/members.queries';
import {
  ALL_GEAR_FILTER,
  GEAR_STATUS_ICON,
  GEAR_STATUS_LABEL_KEY,
  type GearFilter,
  selectGearFilterChips,
  selectGearPageView,
  selectOfferedCopySource,
} from '../../routes/sessions/gear-page.core';
import { Button } from '../atoms/Button';
import { Chip } from '../atoms/Chip';
import { Icon } from '../atoms/Icon';
import { RecordName } from '../atoms/RecordName';
import { EmptyState } from '../molecules/EmptyState';
import { ListRow } from '../molecules/ListRow';
import { MemberChip } from '../molecules/MemberChip';

export interface GearChecklistSectionsProps {
  readonly checklist: GearChecklist;
  readonly members: readonly ListedMember[];
  readonly signedInMemberId: string | null;
  readonly sessionId: string;
  readonly copies: Sends<{ readonly sessionId: string; readonly fromSessionId: string }>;
  readonly onCopy: (fromSessionId: string) => void;
  readonly onHoldingChange: (itemId: string, holding: GearHolding) => void;
  readonly onOpenSheet: (item: GearItemRecord) => void;
}

function HolderMark({
  item,
  members,
}: {
  readonly item: GearItemRecord;
  readonly members: readonly ListedMember[];
}): JSX.Element {
  const holder = findKnown(indexRows(members), item.memberId);
  if (holder === undefined) return <Icon name={GEAR_STATUS_ICON[item.status]} size="lg" />;
  return <MemberChip memberName={holder.firstName} memberColor={holder.color} size="md" />;
}

// @FollowsBlueprint organism-presentational
export function GearChecklistSections({
  checklist,
  members,
  signedInMemberId,
  sessionId,
  copies,
  onCopy,
  onHoldingChange,
  onOpenSheet,
}: GearChecklistSectionsProps): JSX.Element {
  const { t, i18n } = useTranslation();
  const [filter, setFilter] = useState<GearFilter>(ALL_GEAR_FILTER);
  const [isMineOnly, setIsMineOnly] = useState(false);
  const { items } = checklist;
  const view = selectGearPageView(items, { filter, isMineOnly, memberId: signedInMemberId });
  const chips = selectGearFilterChips(view.counts, filter);
  const signedInMember = findKnown(indexRows(members), signedInMemberId);
  const copySource = selectOfferedCopySource(items.length, checklist.copySource);

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        {chips.map((chip) => (
          <Chip
            key={chip.filter}
            pressed={chip.isPressed}
            onPress={() => setFilter(chip.filter)}
            aria-label={t(chip.labelKey)}
          >
            {chip.icon === null ? (
              <span>{t(chip.labelKey)}</span>
            ) : (
              <Icon name={chip.icon} size="md" />
            )}
            <span className="font-mono tabular-nums">{chip.count}</span>
          </Chip>
        ))}
        {signedInMember === undefined ? null : (
          <Chip
            pressed={isMineOnly}
            onPress={() => setIsMineOnly(!isMineOnly)}
            aria-label={t('gear.mineLabel')}
            className="ml-auto pl-1.5"
          >
            <MemberChip
              memberName={signedInMember.firstName}
              memberColor={signedInMember.color}
              size="md"
            />
            <span>{t('gear.mine')}</span>
          </Chip>
        )}
      </div>
      {items.length === 0 ? (
        <EmptyState
          icon="clipboard"
          action={
            copySource === null ? null : (
              <WaitOfRow sends={copies} row={{ sessionId, fromSessionId: copySource.sessionId }}>
                {(isCopying) => (
                  <Button
                    variant="secondary"
                    icon="copy"
                    disabled={isCopying}
                    onClick={() => onCopy(copySource.sessionId)}
                  >
                    {t('gear.copy', {
                      source: copySource.venue ?? formatSessionDate(copySource.date, i18n.language),
                      count: copySource.itemCount,
                    })}
                  </Button>
                )}
              </WaitOfRow>
            )
          }
        >
          {t('gear.empty')}
        </EmptyState>
      ) : null}
      {view.sections.length === 0 ? null : (
        // eslint-disable-next-line borso/no-vertical-scroll-container -- the gear items are one list of like rows under their status, the only thing that scrolls on this screen
        <ul className="relative m-0 flex min-h-13 list-none flex-col gap-3 overflow-y-auto overscroll-contain p-0 *:shrink-0 cramped-room:overflow-visible">
          {view.sections.map((section) => (
            <li key={section.status}>
              <section className="flex flex-col gap-1.5">
                <h2 className="m-0 flex items-center gap-2 py-1 text-label font-medium tracking-wider uppercase text-ink-soft">
                  <span>{t(GEAR_STATUS_LABEL_KEY[section.status])}</span>
                  <span className="ml-auto font-mono">{section.items.length}</span>
                </h2>
                <ul className="m-0 list-none overflow-hidden rounded-lg border border-rule bg-leaf p-0">
                  {section.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex min-h-13 items-center gap-2.5 border-t border-rule pr-3 pl-1 first:border-t-0"
                    >
                      <ListRow
                        isChevronShown={false}
                        aria-label={t('gear.cycle', { label: item.label })}
                        // eslint-disable-next-line borso/row-waits-for-itself -- no send is read here, and nobody holds an item before signing in
                        disabled={signedInMemberId === null}
                        onClick={() => {
                          if (signedInMemberId !== null)
                            onHoldingChange(
                              item.id,
                              nextGearHoldingAfterTap(item.status, signedInMemberId),
                            );
                        }}
                        className="size-11 w-11 shrink-0 justify-center gap-0 rounded-pill text-ink-soft"
                      >
                        <HolderMark item={item} members={members} />
                      </ListRow>
                      <ListRow
                        isChevronShown={false}
                        aria-label={t('gear.edit', { label: item.label })}
                        onClick={() => onOpenSheet(item)}
                        className="min-w-0 flex-1 text-body"
                      >
                        <RecordName name={item.label} />
                      </ListRow>
                    </li>
                  ))}
                </ul>
              </section>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
