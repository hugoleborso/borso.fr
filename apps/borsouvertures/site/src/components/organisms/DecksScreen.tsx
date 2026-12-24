import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/atoms/Card';
import { Panel } from '@/components/atoms/Panel';
import { SectionTabs } from '@/components/atoms/SectionTabs';
import { TabPanel } from '@/components/atoms/TabPanel';
import { DeckRow } from '@/components/molecules/DeckRow';
import { NewCardsPerDaySelect } from '@/components/molecules/NewCardsPerDaySelect';
import { openScreen } from '@/navigation/navigation.store';
import { recordProductEvent } from '@/observability/error-reporting.adapter';
import { useTrainerProgress } from '@/review/trainer-progress.hook';
import { useTrainerStatistics } from '@/review/trainer-statistics.hook';
import { useAppState } from '@/state/appState';
import { DeckDailyReview } from './DeckDailyReview';
import type { AppScreenProps } from './screen.types';

type DecksSection = 'today' | 'decks';

const DECKS_TABS_ID = 'decks';

const DECKS_SECTIONS = ['today', 'decks'] as const satisfies readonly DecksSection[];

const SECTION_LABEL_KEY_BY_SECTION = {
  today: 'decks.screen-sections.today',
  decks: 'decks.screen-sections.decks',
} as const satisfies Record<DecksSection, string>;

function openDeck(deckId: string): void {
  recordProductEvent({ name: 'deck_opened', deckId });
  openScreen({ kind: 'deck', deckId });
}

// @FollowsBlueprint organism-table-dispatch
export function DecksScreen({ decks }: AppScreenProps) {
  const { t } = useTranslation();
  const progress = useTrainerProgress(decks);
  const statistics = useTrainerStatistics(decks);
  const { newCardsPerDay, boardStyle } = useAppState();
  const [shownSection, setShownSection] = useState<DecksSection>('today');
  return (
    <div className="flex flex-col gap-4 pt-2 w-full max-w-xl mx-auto">
      <SectionTabs
        tabs={DECKS_SECTIONS.map((section) => ({
          id: section,
          label: t(SECTION_LABEL_KEY_BY_SECTION[section]),
        }))}
        selectedId={shownSection}
        ariaLabel={t('decks.screen-sections.aria-label')}
        idPrefix={DECKS_TABS_ID}
        onSelect={setShownSection}
      />
      <TabPanel idPrefix={DECKS_TABS_ID} tabId="today" isSelected={shownSection === 'today'}>
        <DeckDailyReview progress={progress} />
        <NewCardsPerDaySelect newCardsPerDay={newCardsPerDay} />
      </TabPanel>
      <TabPanel idPrefix={DECKS_TABS_ID} tabId="decks" isSelected={shownSection === 'decks'}>
        <Panel title={t('decks.title')}>
          <Card>
            <ul className="flex flex-col">
              {decks.map((deck, index) => {
                const deckProgress = progress.deckProgress[index];
                const retention = statistics.recentRetention[index];
                if (deckProgress === undefined || retention === undefined) return null;
                return (
                  <li key={deck.id} className="border-b border-rule last:border-b-0">
                    <DeckRow
                      deck={deck}
                      progress={deckProgress}
                      retention={retention}
                      boardStyle={boardStyle}
                      onOpen={openDeck}
                    />
                  </li>
                );
              })}
            </ul>
          </Card>
        </Panel>
      </TabPanel>
    </div>
  );
}
