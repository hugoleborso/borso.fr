import type { ProgressCardKind, ProgressCardPlay } from '@domain/cities/cities.types';
import { CardFace } from '@site/components/atoms/CardFace';
import { CountBadge } from '@site/components/atoms/CountBadge';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { IconButton } from '@site/components/molecules/IconButton';
import { ResourceCard } from '@site/components/molecules/ResourceCard';
import {
  decideProgressChoice,
  type ProgressCardState,
  readLevyCard,
  readProgressAim,
} from '@site/lib/cities-screen.core';
import { selectCardLabelKey, selectProgressLabelKey } from '@site/lib/game-labels.core';
import { clsx } from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface ProgressCardSheetProps {
  readonly cards: readonly ProgressCardState[];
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
export function ProgressCardSheet({ cards, onPlay, onAim, onDismiss }: ProgressCardSheetProps) {
  const { t } = useTranslation('cities');
  const { t: translateGame } = useTranslation('game');
  const [chosen, setChosen] = useState<ProgressCardKind | null>(null);
  const [picked, setPicked] = useState<ProgressCardPlay | null>(null);
  const chosenCard = cards.find((card) => card.kind === chosen) ?? null;
  const plays = chosenCard?.plays ?? [];
  const aim = readProgressAim(plays);
  const isLevy = aim === 'card';
  const isBoardAim = aim === 'board';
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
      {isLevy ? (
        <div className="flex items-center gap-2">
          <GameIcon concept="action.take-cards" size={20} className="text-yes shrink-0" />
          {plays.map((option) => {
            const card = readLevyCard(option);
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
