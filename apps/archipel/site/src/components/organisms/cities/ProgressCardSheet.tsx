import type { ProgressCardKind, ProgressCardPlay } from '@domain/cities/cities.types';
import type { SeatIndex } from '@domain/game-settings.types';
import { CardFace } from '@site/components/atoms/CardFace';
import { CountBadge } from '@site/components/atoms/CountBadge';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { CardHelp } from '@site/components/atoms/CardHelp';
import { IconButton } from '@site/components/molecules/IconButton';
import { ProgressPicker, type ShownSeat } from '@site/components/organisms/cities/ProgressPicker';
import {
  decideProgressChoice,
  type ProgressCardState,
  readProgressAim,
  requiresPicker,
} from '@site/lib/cities-screen.core';
import { findPickedPlay } from '@site/lib/progress-picks.core';
import {
  selectCardRefusalLabelKey,
  selectProgressHelpKey,
  selectProgressLabelKey,
} from '@site/lib/game-labels.core';
import { clsx } from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface ProgressCardSheetProps {
  readonly cards: readonly ProgressCardState[];
  readonly seatOf: (seat: SeatIndex) => ShownSeat | null;
  readonly onPlay: (play: ProgressCardPlay) => void;
  readonly onAim: (kind: ProgressCardKind) => void;
  readonly onDismiss: () => void;
}

const TRACK_BORDER = {
  science: 'border-track-science',
  trade: 'border-track-trade',
  politics: 'border-track-politics',
} as const;

// @FollowsBlueprint organism-presentational
export function ProgressCardSheet({
  cards,
  seatOf,
  onPlay,
  onAim,
  onDismiss,
}: ProgressCardSheetProps) {
  const { t } = useTranslation('cities');
  const { t: translateGame } = useTranslation('game');
  const [chosen, setChosen] = useState<ProgressCardKind | null>(null);
  const [lastPicked, setPicked] = useState<ProgressCardPlay | null>(null);
  const chosenCard = cards.find((card) => card.kind === chosen) ?? null;
  const picked = findPickedPlay(chosenCard?.plays ?? [], lastPicked);
  const isBoardAim = readProgressAim(chosenCard?.plays ?? []) === 'board';
  const pickableCards = cards.filter(requiresPicker);
  const name = chosenCard === null ? null : t(selectProgressLabelKey(chosenCard.kind));
  const sentence = chosenCard === null ? null : t(selectProgressHelpKey(chosenCard.kind));
  const refusal = chosenCard?.refusal ?? null;
  const reason = refusal === null ? null : translateGame(selectCardRefusalLabelKey(refusal));
  const choice = decideProgressChoice(chosenCard, picked);
  const { aimed, play: chosenPlay } = choice;
  const isReady = aimed !== null || chosenPlay !== null;
  const play = () => {
    if (aimed !== null) {
      onAim(aimed);
      return;
    }
    if (chosenPlay !== null) onPlay(chosenPlay);
  };
  return (
    <SheetPanel dim="medium" label={t('progress.title')} onDismiss={onDismiss}>
      <div className="flex flex-wrap gap-2">
        {cards.map((card) => (
          <button
            key={card.kind}
            type="button"
            aria-label={t(selectProgressLabelKey(card.kind))}
            aria-pressed={card.kind === chosen}
            onClick={() => {
              setChosen(card.kind);
              setPicked(null);
            }}
            className="pressable relative w-16"
            data-progress={card.kind}
          >
            <CardFace
              colour="progress"
              isRaised={card.kind === chosen}
              className={clsx('h-20 w-full border-b-8', TRACK_BORDER[card.track], {
                'saturate-50': card.plays.length === 0,
              })}
            >
              <GameIcon concept={`progress-card.${card.kind}`} size={30} />
            </CardFace>
            <span className="absolute right-0 -bottom-1.5">
              <CountBadge value={card.count} />
            </span>
          </button>
        ))}
      </div>
      <CardHelp name={name} sentence={sentence} reason={reason} />
      {pickableCards.length === 0 ? null : (
        <div className="grid">
          {pickableCards.map((card) => {
            const isChosen = card.kind === chosen;
            return (
              <div
                key={card.kind}
                inert={!isChosen}
                className={clsx('col-start-1 row-start-1 flex min-w-0 flex-col gap-3', {
                  invisible: !isChosen,
                })}
                data-picker={card.kind}
              >
                <ProgressPicker
                  plays={card.plays}
                  picked={isChosen ? picked : null}
                  seatOf={seatOf}
                  onPick={setPicked}
                />
              </div>
            );
          })}
        </div>
      )}
      <div className="flex items-center gap-2">
        <IconButton
          concept="marker.refuse"
          label={translateGame('cancel')}
          tone="stop"
          size="round"
          onPress={onDismiss}
        />
        <span className="flex-1" />
        <IconButton
          concept={isBoardAim ? 'marker.look' : 'action.play-progress-card'}
          label={t('progress.play')}
          tone="go"
          size="wide"
          isDisabled={!isReady}
          onPress={play}
        />
      </div>
    </SheetPanel>
  );
}
