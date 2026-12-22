import type { ProgressCardKind, ProgressCardPlay } from '@domain/cities/cities.types';
import type { PlayerColour, SeatIndex } from '@domain/game-settings.types';
import { ColourDisc } from '@site/components/atoms/ColourDisc';
import { CardFace } from '@site/components/atoms/CardFace';
import { CountBadge } from '@site/components/atoms/CountBadge';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { IconButton } from '@site/components/molecules/IconButton';
import { ResourceCard } from '@site/components/molecules/ResourceCard';
import {
  decideProgressChoice,
  type ProgressCardState,
  readPickedCard,
  readProgressAim,
} from '@site/lib/cities-screen.core';
import { listDieChoices, listSeatChoices, listTrackChoices } from '@site/lib/progress-picks.core';
import {
  selectCardLabelKey,
  selectProgressLabelKey,
  selectTrackLabelKey,
} from '@site/lib/game-labels.core';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { clsx } from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface ShownSeat {
  readonly name: string;
  readonly colour: PlayerColour;
}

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
  const [picked, setPicked] = useState<ProgressCardPlay | null>(null);
  const chosenCard = cards.find((card) => card.kind === chosen) ?? null;
  const plays = chosenCard?.plays ?? [];
  const aim = readProgressAim(plays);
  const isCardPick = aim === 'card';
  const isBoardAim = aim === 'board';
  const isDicePick = aim === 'dice';
  const isTrackPick = aim === 'track';
  const isSeatPick = aim === 'seat';
  const dieRows = listDieChoices(plays, picked);
  const tracks = listTrackChoices(plays, picked);
  const victims = listSeatChoices(plays, picked).flatMap((choice) => {
    const shown = seatOf(choice.seat);
    return shown === null ? [] : [{ ...choice, shown, paint: paintPlayerColour(shown.colour) }];
  });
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
      {isCardPick ? (
        <div className="flex items-center gap-2">
          <GameIcon concept="action.take-cards" size={20} className="text-yes shrink-0" />
          {plays.map((option) => {
            const card = readPickedCard(option);
            if (card === null) return null;
            const isPicked = picked === option;
            return (
              <ResourceCard
                key={card}
                card={card}
                size="small"
                label={translateGame(selectCardLabelKey(card))}
                count={null}
                isRaised={isPicked}
                isDimmed={!isPicked}
                onPress={() => setPicked(option)}
              />
            );
          })}
        </div>
      ) : null}
      {isDicePick
        ? dieRows.map((row, index) => (
            <div key={index} className="flex items-center justify-between gap-1">
              {row.map((die) => (
                <IconButton
                  key={die.value}
                  concept={`die.${die.value}`}
                  label={t('progress.die', { index: die.index + 1, value: die.value })}
                  size="square"
                  tone={die.isPicked ? 'chosen' : 'plain'}
                  isPressed={die.isPicked}
                  onPress={() => setPicked(die.play ?? picked)}
                />
              ))}
            </div>
          ))
        : null}
      {isTrackPick ? (
        <div className="flex items-center justify-center gap-3">
          {tracks.map((option) => (
            <IconButton
              key={option.track}
              concept={`track.${option.track}`}
              label={t(selectTrackLabelKey(option.track))}
              size="square"
              tone={option.isPicked ? 'chosen' : 'plain'}
              isPressed={option.isPicked}
              onPress={() => setPicked(option.play)}
            />
          ))}
        </div>
      ) : null}
      {isSeatPick ? (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {victims.map((option) => (
            <button
              key={option.seat}
              type="button"
              aria-label={option.shown.name}
              aria-pressed={option.isPicked}
              onClick={() => setPicked(option.play)}
              className={clsx(
                'pressable bg-parchment rounded-panel shadow-panel flex min-h-12 max-w-36 min-w-0 items-center gap-2 border-t-4 px-2 py-1',
                { 'ring-ink ring-2': option.isPicked },
              )}
              style={{ borderTopColor: option.paint.body }}
            >
              <ColourDisc fill={option.paint.body} ink={option.paint.ink} size={28} />
              <span className="truncate text-base">{option.shown.name}</span>
            </button>
          ))}
        </div>
      ) : null}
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
