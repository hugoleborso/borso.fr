import type { Action } from '@domain/action.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { DiscardSheet } from '@site/components/organisms/DiscardSheet';
import { ResourcePickSheet } from '@site/components/organisms/ResourcePickSheet';
import { StealSheet } from '@site/components/organisms/StealSheet';
import { readDecisionMoment } from '@site/lib/decision-moment.core';
import {
  listRobbablePanels,
  type PanelState,
  selectDiscardDecision,
  selectStealDecision,
} from '@site/lib/game-screen.core';
import { selectResourceDecision } from '@site/lib/resource-decision.core';
import { ChoiceSheet } from '@site/components/organisms/ChoiceSheet';
import {
  type ChoiceOption,
  composeCardsAnswer,
  selectCardsDecision,
  selectChoiceDecision,
} from '@site/lib/progress-decision.core';
import { useTranslation } from 'react-i18next';

interface DecisionSheetsProps {
  readonly view: SeatView;
  readonly panels: readonly PanelState[];
  readonly nameOf: (seat: SeatIndex) => string;
  readonly onSend: (action: Action) => void;
}

const CHOICE_TITLE_KEY = {
  'give-commodity': 'decision.give-commodity',
  'choose-progress-reward': 'decision.choose-progress-reward',
  'take-progress-card': 'decision.take-progress-card',
  'discard-progress-card': 'decision.discard-progress-card',
} as const;

const CARDS_TITLE_KEY = {
  'give-cards': 'decision.give-cards',
  'take-cards': 'decision.take-cards',
} as const;

const RESOURCE_DECISION_CONCEPT = {
  'choose-gold': 'marker.gold-field',
  'choose-aqueduct-resource': 'track.science',
} as const;

// @FollowsBlueprint organism-presentational
export function DecisionSheets({ view, panels, nameOf, onSend }: DecisionSheetsProps) {
  const { t: translateSea } = useTranslation('sea');
  const { t: translateCities } = useTranslation('cities');
  const moment = readDecisionMoment(view);
  const discard = selectDiscardDecision(view);
  const steal = selectStealDecision(view);
  const resourceDecision = selectResourceDecision(view);
  const choice = selectChoiceDecision(view);
  const cards = selectCardsDecision(view);
  const labelOf = (option: ChoiceOption) => translateCities(option.labelKey);
  const helpOf = ({ helpKey }: ChoiceOption) =>
    helpKey === null ? null : translateCities(helpKey);
  const isGold = resourceDecision?.kind === 'choose-gold';
  const resourceTitle = isGold ? translateSea('gold.title') : translateCities('aqueduct.title');
  return (
    <>
      {discard === null ? null : (
        <DiscardSheet
          key={moment}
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
      {choice === null ? null : (
        <ChoiceSheet
          key={moment}
          title={translateCities(CHOICE_TITLE_KEY[choice.kind])}
          concept={`action.${choice.kind}`}
          options={choice.options}
          labelOf={labelOf}
          helpOf={helpOf}
          onChoose={onSend}
        />
      )}
      {cards === null ? null : (
        <DiscardSheet
          key={moment}
          hand={cards.hand}
          required={cards.required}
          title={translateCities(CARDS_TITLE_KEY[cards.kind])}
          submitLabel={translateCities(CARDS_TITLE_KEY[cards.kind])}
          concept={`action.${cards.kind}`}
          onDiscard={(picked) => onSend(composeCardsAnswer(cards.kind, picked))}
        />
      )}
      {resourceDecision === null ? null : (
        <ResourcePickSheet
          key={moment}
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
