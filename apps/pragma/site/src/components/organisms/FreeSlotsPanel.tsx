/** @Feature sessions */

import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type FreeSlotsView,
  formatFreeSlot,
  type NamedExclusion,
  nameExclusions,
  selectExclusionMessageKey,
  selectFreeSlotsView,
} from '../../lib/free-slots.utils';
import { useIsOnline } from '../../lib/online-status.hook';
import { useFreeSlots } from '../../lib/queries/free-slots.queries';
import { useMembersList } from '../../lib/queries/members.queries';
import { ReadStatus } from '../molecules/ReadStatus';
import { Button } from '../atoms/Button';
import { ButtonLink } from '../atoms/ButtonLink';
import { OfflineStandIn } from '../atoms/OfflineStandIn';
import { PinnedControls } from '../atoms/PinnedControls';
import { FreeSlotRow } from '../molecules/FreeSlotRow';
import { Sheet } from '../molecules/Sheet';
import { CALENDAR_SECTION_PATH } from './calendar-feed-form.utils';

export interface FreeSlotsPanelProps {
  readonly pinnedArea: HTMLElement | null;
  readonly onBook: (start: Date) => void;
}

interface FreeSlot {
  readonly start: string;
  readonly end: string;
}

interface ViewProps {
  readonly slots: readonly FreeSlot[];
  readonly onBook: (start: Date) => void;
}

const NO_SLOTS: readonly FreeSlot[] = [];

function MissingCalendars({
  exclusions,
}: {
  readonly exclusions: readonly NamedExclusion[];
}): JSX.Element {
  const { t } = useTranslation();
  const [isListOpen, setIsListOpen] = useState(false);
  const title = t('freeSlots.excluded.count', { count: exclusions.length });
  return (
    <>
      <Button
        variant="quiet"
        icon="calendar"
        className="-ml-3 self-start"
        onClick={() => setIsListOpen(true)}
      >
        {title}
      </Button>
      {isListOpen ? (
        <Sheet title={title} label={title} onClose={() => setIsListOpen(false)}>
          <ul className="m-0 flex list-none flex-col gap-2 p-0 text-body text-ink">
            {exclusions.map((exclusion, index) => (
              <li key={index} className="wrap-anywhere">
                {t(selectExclusionMessageKey(exclusion), {
                  name: exclusion.firstName,
                  calendar: exclusion.calendarName,
                  position: exclusion.calendarPosition,
                })}
              </li>
            ))}
          </ul>
        </Sheet>
      ) : null}
    </>
  );
}

function LoadingView(): JSX.Element {
  const { t } = useTranslation();
  return <p className="text-ink-soft italic text-meta">{t('freeSlots.loading')}</p>;
}

function NoCalendarAtAllView(): JSX.Element {
  const { t } = useTranslation();
  return (
    <>
      <p className="text-meta text-ink-soft m-0">{t('freeSlots.noCalendarAtAll')}</p>
      <ButtonLink
        to={CALENDAR_SECTION_PATH}
        variant="secondary"
        icon="calendar"
        className="self-start"
      >
        {t('freeSlots.connectYours')}
      </ButtonLink>
    </>
  );
}

function NoSlotView(): JSX.Element {
  const { t } = useTranslation();
  return <p className="text-meta text-ink-soft">{t('freeSlots.none')}</p>;
}

function SlotsView({ slots, onBook }: ViewProps): JSX.Element {
  const { t, i18n } = useTranslation();
  return (
    <ul className="flex flex-col gap-1.5 p-0 m-0 list-none" aria-label={t('freeSlots.title')}>
      {slots.map((slot) => {
        const formatted = formatFreeSlot(slot.start, slot.end, i18n.language);
        return (
          <FreeSlotRow
            key={slot.start}
            day={formatted.day}
            hours={formatted.hours}
            onBook={() => onBook(new Date(slot.start))}
          />
        );
      })}
    </ul>
  );
}

const VIEW_COMPONENT: Readonly<Record<FreeSlotsView, (props: ViewProps) => JSX.Element>> = {
  loading: LoadingView,
  'no-calendar-at-all': NoCalendarAtAllView,
  'no-slot': NoSlotView,
  slots: SlotsView,
};

// @FollowsBlueprint organism-query-owning
export function FreeSlotsPanel({ pinnedArea, onBook }: FreeSlotsPanelProps): JSX.Element {
  const isOnline = useIsOnline();
  const freeSlotsQuery = useFreeSlots(isOnline);
  const membersQuery = useMembersList();
  const slots = freeSlotsQuery.data?.slots ?? NO_SLOTS;
  const members = membersQuery.data?.members;
  const excludedMembers = freeSlotsQuery.data?.excludedMembers ?? [];
  const reads = excludedMembers.length === 0 ? [freeSlotsQuery] : [freeSlotsQuery, membersQuery];
  const exclusions = nameExclusions(excludedMembers, members);
  const view = selectFreeSlotsView({
    isLoaded: freeSlotsQuery.data !== undefined,
    slotCount: slots.length,
    exclusions: excludedMembers,
    memberCount: members?.length ?? 0,
  });
  const View = VIEW_COMPONENT[view];
  const isCountShown = exclusions.length > 0 && view !== 'no-calendar-at-all';

  if (!isOnline) return <OfflineStandIn />;
  return (
    <div className="flex flex-col gap-2">
      <ReadStatus outcome={selectReadOutcome(reads)}>
        {isCountShown ? (
          <PinnedControls area={pinnedArea}>
            <MissingCalendars exclusions={exclusions} />
          </PinnedControls>
        ) : null}
        <View slots={slots} onBook={onBook} />
      </ReadStatus>
    </div>
  );
}
