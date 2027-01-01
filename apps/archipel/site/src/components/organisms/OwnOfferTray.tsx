import type { HandCard } from '@domain/board/board.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { TradeOffer } from '@domain/game-state.types';
import { IconButton } from '@site/components/molecules/IconButton';
import { OfferAnswerButton } from '@site/components/molecules/OfferAnswerButton';
import { TradeTray } from '@site/components/organisms/TradeTray';
import { projectOfferAnswers } from '@site/lib/game-hand.core';
import { useSpokenTerms } from '@site/lib/spoken-names.hook';
import { requiresTwoAnswerRows } from '@site/lib/trade-answers.core';
import type { SeatPaint } from '@site/styles/player-colours.utils';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

interface OwnOfferTrayProps {
  readonly offer: TradeOffer;
  readonly isSending: boolean;
  readonly nameOf: (seat: SeatIndex) => string;
  readonly paintOf: (seat: SeatIndex) => SeatPaint | null;
  readonly onCycleReceived: (card: HandCard) => void;
  readonly onDropGiven: (card: HandCard) => void;
  readonly onWithdraw: () => void;
  readonly onConfirmWith: (seat: SeatIndex) => void;
}

// @FollowsBlueprint organism-presentational
export function OwnOfferTray({
  offer,
  isSending,
  nameOf,
  paintOf,
  onCycleReceived,
  onDropGiven,
  onWithdraw,
  onConfirmWith,
}: OwnOfferTrayProps) {
  const { t } = useTranslation('game');
  const spokenTerms = useSpokenTerms();
  const answers = projectOfferAnswers(offer);
  const hasTwoRows = requiresTwoAnswerRows(answers.length);
  return (
    <div className="pointer-events-none! flex min-h-0 w-full flex-1 flex-col items-center [container-type:size] *:pointer-events-auto">
      <TradeTray
        label={t('trade.ownOffer', spokenTerms(offer))}
        received={offer.receive}
        given={offer.give}
        onCycleReceived={onCycleReceived}
        onDropGiven={onDropGiven}
        aside={
          <IconButton
            concept="marker.refuse"
            label={t('trade.withdraw')}
            tone="stop"
            size="round"
            isDisabled={isSending}
            onPress={onWithdraw}
          />
        }
        answers={
          <ul
            className={clsx(
              // eslint-disable-next-line borso/no-vertical-scroll-container -- the one list of the tray, the answers of the other players
              '-mx-1 -mt-1 -mb-1 cramped:mb-0 grid min-h-0 auto-rows-max gap-x-1 overflow-y-auto px-1 pt-1',
              hasTwoRows
                ? 'grid-cols-3 landscape:max-lg:auto-cols-fr landscape:max-lg:grid-flow-col landscape:max-lg:grid-cols-none'
                : 'auto-cols-fr grid-flow-col',
            )}
            data-rows={hasTwoRows ? 'two' : 'one'}
          >
            {answers.map((answer) => (
              <li key={answer.seat} className="contents">
                <OfferAnswerButton
                  answer={answer}
                  name={nameOf(answer.seat)}
                  paint={paintOf(answer.seat)}
                  label={
                    answer.counter === null
                      ? t('trade.confirmWith', { name: nameOf(answer.seat) })
                      : t('trade.confirmCounterWith', {
                          name: nameOf(answer.seat),
                          ...spokenTerms(answer.counter),
                        })
                  }
                  onPress={() => onConfirmWith(answer.seat)}
                />
              </li>
            ))}
          </ul>
        }
      />
    </div>
  );
}
