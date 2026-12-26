import type { SeatIndex } from '@domain/game-settings.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { BankRow } from '@site/components/organisms/BankRow';
import { BarbarianTrack } from '@site/components/organisms/cities/BarbarianTrack';
import { LogView, type LogViewProps } from '@site/components/organisms/LogView';
import { SeatStrip } from '@site/components/organisms/SeatStrip';
import { projectBarbarianTrack } from '@site/lib/cities-screen.core';
import type { PanelState } from '@site/lib/game-screen.core';
import { isRowCompact, listStripSeats, type SharedClock } from '@site/lib/seat-strip.core';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface TableSideColumnProps extends Omit<LogViewProps, 'onDismiss'> {
  readonly view: SeatView;
  readonly panels: readonly PanelState[];
  readonly nameOf: (seat: SeatIndex) => string;
  readonly isWide: boolean;
  readonly sharedClock: SharedClock | null;
  readonly onOpenOwnSeat: () => void;
  readonly children: ReactNode;
}

// @FollowsBlueprint organism-presentational
export function TableSideColumn({
  view,
  panels,
  nameOf,
  isWide,
  sharedClock,
  onOpenOwnSeat,
  entries,
  pinned,
  reactions,
  ownColour,
  seatOf,
  sentenceOf,
  children,
}: TableSideColumnProps) {
  const { t } = useTranslation('log');
  const barbarians = projectBarbarianTrack(view);
  return (
    <div className="contents lg:relative lg:flex lg:min-h-0 lg:w-72 lg:shrink-0 lg:flex-col lg:gap-1 xl:w-88">
      <SeatStrip
        seats={listStripSeats(view, panels)}
        nameOf={nameOf}
        isWide={isWide}
        isRush={view.settings.mode === 'rush'}
        isCompact={isRowCompact(view)}
        sharedClock={sharedClock}
        onOpenOwnSeat={onOpenOwnSeat}
      />
      {barbarians === null ? null : <BarbarianTrack barbarians={barbarians} colour={ownColour} />}
      {isWide ? <BankRow view={view} /> : null}
      {isWide ? (
        <section
          aria-label={t('title')}
          className="bg-panel-face rounded-panel shadow-panel flex min-h-0 flex-1 flex-col gap-2 p-2"
        >
          <LogView
            entries={entries}
            pinned={pinned}
            reactions={reactions}
            ownColour={ownColour}
            seatOf={seatOf}
            sentenceOf={sentenceOf}
            onDismiss={null}
          />
        </section>
      ) : null}
      {children}
    </div>
  );
}
