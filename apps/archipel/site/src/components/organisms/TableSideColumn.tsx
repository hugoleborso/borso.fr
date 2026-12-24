import type { SeatIndex } from '@domain/game-settings.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { selectTurnSeat } from '@site/lib/turn-light.core';
import { BankRow } from '@site/components/organisms/BankRow';
import { BarbarianTrack } from '@site/components/organisms/cities/BarbarianTrack';
import { LogView, type LogViewProps } from '@site/components/organisms/LogView';
import { OpponentStrip } from '@site/components/organisms/OpponentStrip';
import { projectBarbarianTrack } from '@site/lib/cities-screen.core';
import { listOpponentPanels, type PanelState, selectOwnSeat } from '@site/lib/game-screen.core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface TableSideColumnProps extends Omit<LogViewProps, 'onDismiss'> {
  readonly view: SeatView;
  readonly panels: readonly PanelState[];
  readonly nameOf: (seat: SeatIndex) => string;
  readonly isWide: boolean;
}

// @FollowsBlueprint organism-presentational
export function TableSideColumn({
  view,
  panels,
  nameOf,
  isWide,
  entries,
  pinned,
  reactions,
  ownColour,
  seatOf,
  sentenceOf,
}: TableSideColumnProps) {
  const { t } = useTranslation('log');
  const [openSeat, setOpenSeat] = useState<SeatIndex | null>(null);
  const own = selectOwnSeat(view);
  const isSpectating = own === null;
  const barbarians = projectBarbarianTrack(view);
  return (
    <div className="contents lg:flex lg:min-h-0 lg:w-72 lg:shrink-0 lg:flex-col lg:gap-1 xl:w-88">
      <OpponentStrip
        panels={isSpectating ? panels : listOpponentPanels(panels, own)}
        nameOf={nameOf}
        openSeat={openSeat}
        onToggle={(seat) => setOpenSeat(openSeat === seat ? null : seat)}
        isSpectating={isSpectating}
        isStacked={isWide}
        isTurnHeld={selectTurnSeat(view) !== null}
      />
      {barbarians === null ? null : <BarbarianTrack barbarians={barbarians} colour={ownColour} />}
      {isWide ? <BankRow view={view} /> : null}
      {isWide ? (
        <section
          aria-label={t('title')}
          className="bg-parchment rounded-panel shadow-panel flex min-h-0 flex-1 flex-col gap-2 p-2"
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
    </div>
  );
}
