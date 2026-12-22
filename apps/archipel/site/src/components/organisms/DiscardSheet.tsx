import { selectCardLabelKey } from '@site/lib/game-labels.core';
import type { HandCardCounts } from '@domain/board/board.types';
import { GameIcon } from '@site/components/atoms/GameIcon';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { IconButton } from '@site/components/molecules/IconButton';
import { ResourceCard } from '@site/components/molecules/ResourceCard';
import {
  addToDiscard,
  autoPickDiscard,
  countDiscarded,
  countHand,
  isDiscardComplete,
  keepHeldCards,
  projectDiscardCards,
  removeFromDiscard,
} from '@site/lib/discard-draft.core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface DiscardSheetProps {
  readonly hand: HandCardCounts;
  readonly required: number;
  readonly onDiscard: (cards: HandCardCounts) => void;
  readonly title?: string;
  readonly submitLabel?: string;
  readonly concept?: IconConcept;
}

// @FollowsBlueprint organism-presentational
export function DiscardSheet({
  hand,
  required,
  onDiscard,
  title,
  submitLabel,
  concept = 'action.discard',
}: DiscardSheetProps) {
  const { t } = useTranslation('game');
  const [picked, setPicked] = useState<HandCardCounts>({});
  const chosen = keepHeldCards(picked, hand, required);
  const handTotal = countHand(hand);
  const cards = projectDiscardCards(hand, chosen);
  return (
    <SheetPanel dim="medium" label={title ?? t('discard.title')}>
      <div className="flex items-center justify-center gap-2 text-2xl">
        <GameIcon concept={concept} size={24} className="text-no" />
        <span>{`${countDiscarded(chosen)}/${required}`}</span>
        <span className="text-ink-soft ml-auto flex items-center gap-1 text-base">
          <GameIcon concept="marker.hand" size={18} />
          {handTotal}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <GameIcon concept="marker.hand" size={20} className="shrink-0" />
        {cards.map(({ card, kept, isKept }) => (
          <ResourceCard
            key={card}
            card={card}
            label={t(selectCardLabelKey(card))}
            count={kept}
            isDimmed={!isKept}
            onPress={() => setPicked(addToDiscard(chosen, card, hand, required))}
          />
        ))}
      </div>
      <div className="flex min-h-12 items-center gap-2">
        <GameIcon concept={concept} size={20} className="text-no shrink-0" />
        {cards.map(({ card, discarded, isDiscarded }) =>
          isDiscarded ? (
            <ResourceCard
              key={card}
              card={card}
              label={t('discard.takeBack', { card: t(selectCardLabelKey(card)) })}
              count={discarded}
              isRaised
              onPress={() => setPicked(removeFromDiscard(chosen, card))}
            />
          ) : (
            <span
              key={card}
              className="border-parchment-edge/50 rounded-card h-12 flex-1 border-2 border-dashed"
            />
          ),
        )}
      </div>
      <div className="flex items-center gap-2">
        <IconButton
          concept="ui.auto-pick"
          label={t('discard.autoPick')}
          size="square"
          onPress={() => setPicked(autoPickDiscard(hand, required))}
        />
        <IconButton
          concept="ui.reset"
          label={t('discard.reset')}
          size="square"
          onPress={() => setPicked({})}
        />
        <span className="flex-1" />
        <IconButton
          concept="marker.accept"
          label={submitLabel ?? t('discard.submit')}
          tone="go"
          size="round"
          isDisabled={!isDiscardComplete(chosen, required)}
          onPress={() => onDiscard(chosen)}
        />
      </div>
    </SheetPanel>
  );
}
