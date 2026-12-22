import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { Panel } from '@/components/atoms/Panel';
import { OpponentStrengthSelect } from '@/components/molecules/OpponentStrengthSelect';
import type { BuiltDeck } from '@/decks/deck.utils';
import { deckGameMachine } from '@/opponent/deck-game-machine.setup';
import { useAppState } from '@/state/appState';

interface DeckGameStartProps {
  deck: BuiltDeck;
}

// @FollowsBlueprint organism-presentational
export function DeckGameStart({ deck }: DeckGameStartProps) {
  const { t } = useTranslation();
  const { opponentStrength } = useAppState();
  return (
    <Panel title={t('opponent.title')}>
      <div className="flex flex-col gap-4">
        <OpponentStrengthSelect strength={opponentStrength} />
        <Button
          label={t('opponent.start')}
          variant="primary"
          onActivate={() => deckGameMachine.start(deck)}
        />
      </div>
    </Panel>
  );
}
