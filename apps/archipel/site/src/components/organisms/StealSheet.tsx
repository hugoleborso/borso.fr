import type { SeatIndex } from '@domain/game-settings.types';
import { CardFace } from '@site/components/atoms/CardFace';
import { ColourDisc } from '@site/components/atoms/ColourDisc';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import type { PanelState } from '@site/lib/game-screen.core';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { deriveStealNameRoom, selectStealNameSize, type StealNameSize } from './steal-name.core';

interface StealSheetProps {
  readonly victims: readonly PanelState[];
  readonly nameOf: (seat: SeatIndex) => string;
  readonly onSteal: (seat: SeatIndex) => void;
}

const SHOWN_CARD_BACKS = 3;

const MOST_VICTIMS_PER_ROW = 3;

const NAME_CLASS_BY_SIZE: Readonly<Record<StealNameSize, string>> = {
  usual: 'text-sm',
  small: 'text-label sm:text-sm',
  smallest: 'text-xs sm:text-sm',
};

// @FollowsBlueprint organism-presentational
export function StealSheet({ victims, nameOf, onSteal }: StealSheetProps) {
  const { t } = useTranslation('game');
  const cardsPerRow = Math.min(victims.length, MOST_VICTIMS_PER_ROW);
  const nameRoom = deriveStealNameRoom(cardsPerRow);
  return (
    <SheetPanel dim="medium" label={t('steal.title')}>
      <div className="flex items-center justify-center gap-2" aria-hidden="true">
        <GameIcon concept="action.steal" size={26} />
        <CardFace colour="back" className="h-7 w-5">
          {null}
        </CardFace>
      </div>
      <div
        className="grid gap-2"
        style={{
          gridTemplateColumns: `repeat(${cardsPerRow}, minmax(0, 1fr))`,
        }}
      >
        {victims.map((victim) => {
          const paint = paintPlayerColour(victim.colour);
          return (
            <button
              key={victim.seat}
              type="button"
              aria-label={t('steal.from', {
                name: nameOf(victim.seat),
                cards: t('panel.cards', { count: victim.handCount }),
              })}
              onClick={() => onSteal(victim.seat)}
              className="pressable bg-parchment rounded-panel shadow-panel flex min-h-40 flex-col items-center gap-2 overflow-hidden border-t-4 px-1 py-2"
              style={{ borderTopColor: paint.body }}
            >
              <ColourDisc fill={paint.body} ink={paint.ink} size={52} />
              <span
                className={clsx(
                  'max-w-full wrap-anywhere',
                  NAME_CLASS_BY_SIZE[selectStealNameSize(nameOf(victim.seat), nameRoom)],
                )}
              >
                {nameOf(victim.seat)}
              </span>
              <span className="flex items-center gap-1">
                {Array.from(
                  { length: Math.min(victim.handCount, SHOWN_CARD_BACKS) },
                  (_, index) => (
                    <CardFace key={index} colour="back" className="h-7 w-5">
                      {null}
                    </CardFace>
                  ),
                )}
                <span className="text-base">{victim.handCount}</span>
              </span>
            </button>
          );
        })}
      </div>
    </SheetPanel>
  );
}
