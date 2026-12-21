import { selectDevelopmentLabelKey, selectResourceLabelKey } from '@site/lib/game-labels.core';
import { clsx } from 'clsx';
import type { DevelopmentCardPlay } from '@domain/action.types';
import { RESOURCES, type Resource } from '@domain/board/board.types';
import type { DevelopmentCardKind } from '@domain/game-state.types';
import { CardFace } from '@site/components/atoms/CardFace';
import { CountBadge } from '@site/components/atoms/CountBadge';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { IconButton } from '@site/components/molecules/IconButton';
import { ResourceCard } from '@site/components/molecules/ResourceCard';
import {
  addPickedResource,
  countResourcesToPick,
  type DevelopmentCardState,
  findDevelopmentPlay,
} from '@site/lib/game-hand.core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface DevelopmentCardSheetProps {
  readonly cards: readonly DevelopmentCardState[];
  readonly onPlay: (play: DevelopmentCardPlay) => void;
  readonly onDismiss: () => void;
}

// @FollowsBlueprint organism-presentational
export function DevelopmentCardSheet({ cards, onPlay, onDismiss }: DevelopmentCardSheetProps) {
  const { t } = useTranslation('game');
  const [chosen, setChosen] = useState<DevelopmentCardKind | null>(null);
  const [picked, setPicked] = useState<readonly Resource[]>([]);
  const chosenCard = cards.find((card) => card.kind === chosen) ?? null;
  const toPick = chosen === null ? 0 : countResourcesToPick(chosen);
  const play = chosenCard === null ? null : findDevelopmentPlay(chosenCard.plays, picked);
  const isPicking = toPick > 0;
  const pick = (resource: Resource) => setPicked(addPickedResource(picked, resource, toPick));

  return (
    <SheetPanel dim="medium" label={t('development.title')} onDismiss={onDismiss}>
      <div className="flex gap-2">
        {cards.map((card) => {
          const isHeld = card.count > 0;
          return (
            <button
              key={card.kind}
              type="button"
              aria-label={t(selectDevelopmentLabelKey(card.kind))}
              aria-pressed={card.kind === chosen}
              disabled={!isHeld}
              onClick={() => {
                setChosen(card.kind);
                setPicked([]);
              }}
              className="pressable relative flex-1 disabled:opacity-40"
            >
              <CardFace
                colour="development"
                isRaised={card.kind === chosen}
                className={clsx('h-24 w-full', { 'saturate-50': card.plays.length === 0 })}
              >
                <GameIcon
                  concept={`development-card.${card.kind}`}
                  size={30}
                  className="text-on-dark"
                />
              </CardFace>
              {isHeld ? (
                <span className="absolute right-0 -bottom-1.5">
                  <CountBadge value={card.count} />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      {isPicking ? (
        <div className="flex items-center gap-2">
          <GameIcon concept="ui.increase" size={20} className="text-yes shrink-0" />
          {RESOURCES.map((resource) => {
            const count = picked.filter((candidate) => candidate === resource).length;
            return (
              <ResourceCard
                key={resource}
                card={resource}
                size="small"
                label={t(selectResourceLabelKey(resource))}
                count={count}
                isRaised={count > 0}
                isDimmed={count === 0}
                onPress={() => pick(resource)}
              />
            );
          })}
        </div>
      ) : null}
      <div className="flex items-center gap-2">
        <IconButton
          concept="marker.refuse"
          label={t('cancel')}
          tone="stop"
          size="round"
          onPress={onDismiss}
        />
        <span className="flex-1" />
        <IconButton
          concept="action.play-development-card"
          label={t('development.play')}
          tone="go"
          size="wide"
          isDisabled={play === null}
          onPress={play === null ? undefined : () => onPlay(play)}
        />
      </div>
    </SheetPanel>
  );
}
