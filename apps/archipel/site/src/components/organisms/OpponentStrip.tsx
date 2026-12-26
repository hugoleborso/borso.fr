import type { SeatIndex } from '@domain/game-settings.types';
import { DismissLayer } from '@site/components/atoms/DismissLayer';
import { OpponentPanel } from '@site/components/molecules/OpponentPanel';
import { SeatDetail } from '@site/components/molecules/SeatDetail';
import type { PanelState } from '@site/lib/game-screen.core';
import { layOutPanels } from '@site/lib/panel-layout.core';
import { listHeldAwards } from '@site/lib/held-awards.core';
import { useSpokenAwards } from '@site/lib/spoken-names.hook';
import { clsx } from 'clsx';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

interface OpponentStripProps {
  readonly panels: readonly PanelState[];
  readonly nameOf: (seat: SeatIndex) => string;
  readonly openSeat: SeatIndex | null;
  readonly onToggle: (seat: SeatIndex) => void;
  readonly isSpectating: boolean;
  readonly isStacked?: boolean;
  readonly isTurnHeld?: boolean;
}

const PANEL_COLUMNS: Readonly<Record<number, string>> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
};

// @FollowsBlueprint organism-presentational
export function OpponentStrip({
  panels,
  nameOf,
  openSeat,
  onToggle,
  isSpectating,
  isStacked = false,
  isTurnHeld = false,
}: OpponentStripProps) {
  const { t } = useTranslation('game');
  const detailId = useId();
  const withAwards = useSpokenAwards();
  const { perRow, isOneRowWhenShort } = layOutPanels(panels.length, { isSpectating, isStacked });
  const opened = panels.find((panel) => panel.seat === openSeat) ?? null;
  return (
    <div className={clsx('relative shrink-0', { 'z-30': opened !== null })}>
      {opened === null ? null : (
        <DismissLayer tone="light" reach="screen" onDismiss={() => onToggle(opened.seat)} />
      )}
      <div
        className={clsx('relative z-10 grid gap-1', PANEL_COLUMNS[perRow], {
          'short:auto-cols-fr short:grid-flow-col short:grid-cols-none': isOneRowWhenShort,
        })}
      >
        {panels.map((panel) => (
          <OpponentPanel
            key={panel.seat}
            panel={panel}
            name={nameOf(panel.seat)}
            label={withAwards(
              t('panel.label', {
                name: nameOf(panel.seat),
                points: t('panel.points', { count: panel.points }),
                cards: t('panel.cards', { count: panel.handCount }),
              }),
              listHeldAwards(panel),
            )}
            isOpen={panel.seat === openSeat}
            detailId={detailId}
            isWide={isStacked}
            isNarrowWhenShort={isOneRowWhenShort}
            isQuiet={isTurnHeld && !panel.isActive}
            onPress={() => onToggle(panel.seat)}
          />
        ))}
      </div>
      {opened === null ? null : (
        <div id={detailId} className="animate-pop absolute inset-x-0 top-full z-30 mt-1">
          <SeatDetail panel={opened} name={nameOf(opened.seat)} />
        </div>
      )}
    </div>
  );
}
