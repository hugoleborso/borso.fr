import type { Action } from '@domain/action.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { DiscardSheet } from '@site/components/organisms/DiscardSheet';
import { ResourcePickSheet } from '@site/components/organisms/ResourcePickSheet';
import { StealSheet } from '@site/components/organisms/StealSheet';
import {
  listRobbablePanels,
  type PanelState,
  selectDiscardDecision,
  selectStealDecision,
} from '@site/lib/game-screen.core';
import { selectResourceDecision } from '@site/lib/resource-decision.core';
import { useTranslation } from 'react-i18next';

interface DecisionSheetsProps {
  readonly view: SeatView;
  readonly panels: readonly PanelState[];
  readonly nameOf: (seat: SeatIndex) => string;
  readonly onSend: (action: Action) => void;
}

const RESOURCE_DECISION_CONCEPT = {
  'choose-gold': 'marker.gold-field',
  'choose-aqueduct-resource': 'track.science',
} as const;

// @FollowsBlueprint organism-presentational
export function DecisionSheets({ view, panels, nameOf, onSend }: DecisionSheetsProps) {
  const { t: translateSea } = useTranslation('sea');
  const { t: translateCities } = useTranslation('cities');
  const discard = selectDiscardDecision(view);
  const steal = selectStealDecision(view);
  const resourceDecision = selectResourceDecision(view);
  const isGold = resourceDecision?.kind === 'choose-gold';
  const resourceTitle = isGold ? translateSea('gold.title') : translateCities('aqueduct.title');
  return (
    <>
      {discard === null ? null : (
        <DiscardSheet
          key={view.revision}
          hand={view.ownHand?.hand ?? {}}
          required={discard.count}
          onDiscard={(cards) => onSend({ type: 'discard', cards })}
        />
      )}
      {steal === null ? null : (
        <StealSheet
          victims={listRobbablePanels(panels, steal.victims)}
          nameOf={nameOf}
          onSteal={(victim) => onSend({ type: 'steal', victim })}
        />
      )}
      {resourceDecision === null ? null : (
        <ResourcePickSheet
          key={view.revision}
          title={resourceTitle}
          concept={RESOURCE_DECISION_CONCEPT[resourceDecision.kind]}
          required={resourceDecision.required}
          legalActions={view.legalActions}
          onChoose={onSend}
        />
      )}
    </>
  );
}
