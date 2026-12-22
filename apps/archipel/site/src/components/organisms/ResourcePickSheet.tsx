import type { Action } from '@domain/action.types';
import { type HandCardCounts, RESOURCES } from '@domain/board/board.types';
import { GameIcon } from '@site/components/atoms/GameIcon';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { IconButton } from '@site/components/molecules/IconButton';
import { ResourceCard } from '@site/components/molecules/ResourceCard';
import { selectResourceLabelKey } from '@site/lib/game-labels.core';
import { findResourceDecisionAction, pickResource } from '@site/lib/resource-decision.core';
import { countCards } from '@domain/rules/hand.core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface ResourcePickSheetProps {
  readonly title: string;
  readonly concept: IconConcept;
  readonly required: number;
  readonly legalActions: readonly Action[];
  readonly onChoose: (action: Action) => void;
}

// @FollowsBlueprint organism-presentational
export function ResourcePickSheet({
  title,
  concept,
  required,
  legalActions,
  onChoose,
}: ResourcePickSheetProps) {
  const { t } = useTranslation('game');
  const [picked, setPicked] = useState<HandCardCounts>({});
  const chosen = findResourceDecisionAction(legalActions, picked);
  return (
    <SheetPanel dim="medium" label={title}>
      <div className="flex items-center justify-center gap-2 text-2xl">
        <GameIcon concept={concept} size={28} className="text-gold-deep" />
        <span>{`${countCards(picked)}/${required}`}</span>
      </div>
      <div className="flex items-center gap-2">
        {RESOURCES.map((resource) => {
          const count = picked[resource] ?? 0;
          return (
            <ResourceCard
              key={resource}
              card={resource}
              label={t(selectResourceLabelKey(resource))}
              count={count}
              isRaised={count > 0}
              isDimmed={count === 0}
              onPress={() => setPicked(pickResource(picked, resource, required))}
            />
          );
        })}
      </div>
      <div className="flex items-center gap-2">
        <IconButton
          concept="ui.reset"
          label={t('discard.reset')}
          size="square"
          onPress={() => setPicked({})}
        />
        <span className="flex-1" />
        <IconButton
          concept="marker.accept"
          label={t('confirm')}
          tone="go"
          size="round"
          isDisabled={chosen === null}
          onPress={chosen === null ? undefined : () => onChoose(chosen)}
        />
      </div>
    </SheetPanel>
  );
}
