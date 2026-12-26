import { useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { ActionBar } from '@/components/atoms/ActionBar';
import { Button } from '@/components/atoms/Button';
import { DisplayTitle } from '@/components/atoms/DisplayTitle';
import { MiniBoard } from '@/components/atoms/MiniBoard';
import { SectionTabs } from '@/components/atoms/SectionTabs';
import { TabPanel } from '@/components/atoms/TabPanel';
import { DeckLineRow } from '@/components/molecules/DeckLineRow';
import { IconButton } from '@/components/molecules/IconButton';
import type { CalendarDay } from '@domain/calendar-day.core';
import { findDeck, hasMovesToPlay } from '@/decks/card.core';
import type { BuiltDeck } from '@/decks/deck.utils';
import { selectDeckName } from '@/decks/idea.utils';
import { openScreen } from '@/navigation/navigation.store';
import { deckGameMachine } from '@/opponent/deck-game-machine.setup';
import { isDeckGameOn } from '@/opponent/deck-game-machine.utils';
import { buildDeckPreviewFen } from '@/openings/previews.utils';
import { type DeckProgress, findDeckProgress } from '@/review/daily-plan.core';
import { type DeckActionKind, selectDeckAction } from '@/review/line-progress.core';
import { useTrainerProgress } from '@/review/trainer-progress.hook';
import { useAppState } from '@/state/appState';
import type { Side } from '@/state/persistedState.utils';
import { DeckGame } from './DeckGame';
import { DeckGameStart } from './DeckGameStart';
import type { AppScreenProps } from './screen.types';

type DeckSection = 'lines' | 'traps' | 'play';

const DECK_TABS_ID = 'deck';

const PAGE_CLASS = 'flex flex-col gap-4 sideways:gap-1.5 w-full max-w-xl mx-auto lg:max-w-none';

const DECK_SECTIONS = ['lines', 'traps', 'play'] as const satisfies readonly DeckSection[];

const SECTION_LABEL_KEY_BY_SECTION = {
  lines: 'decks.sections.lines',
  traps: 'decks.sections.traps',
  play: 'decks.sections.play',
} as const satisfies Record<DeckSection, string>;

const ACTION_LABEL_KEY_BY_KIND = {
  learn: 'decks.learn',
  review: 'decks.review',
} as const satisfies Record<DeckActionKind, string>;

const SIDE_KEY_BY_SIDE = {
  white: 'decks.side.white',
  black: 'decks.side.black',
} as const satisfies Record<Side, string>;

interface DeckHeaderProps {
  deck: BuiltDeck;
  name: string;
}

function DeckHeader({ deck, name }: DeckHeaderProps) {
  const { t } = useTranslation();
  const { boardStyle } = useAppState();
  const isSideTold = hasMovesToPlay(deck);
  return (
    <div className="flex items-center gap-3 pt-1">
      <IconButton
        label={t('decks.back')}
        icon="chevron-left"
        onActivate={() => openScreen({ kind: 'decks' })}
      />
      <MiniBoard
        fen={buildDeckPreviewFen(deck.lines)}
        boardStyleId={boardStyle}
        orientation={deck.side}
      />
      <div className="flex flex-col min-w-0">
        <DisplayTitle text={name} size="section" />
        {isSideTold ? (
          <p className="text-sm text-ink-muted">{t(SIDE_KEY_BY_SIDE[deck.side])}</p>
        ) : null}
      </div>
    </div>
  );
}

interface DeckCardsProps {
  progress: DeckProgress;
  actionLabel: string;
}

function DeckCards({ progress, actionLabel }: DeckCardsProps) {
  const { t } = useTranslation();
  const { deckId, cardIds, dueCardIds, newCardIds } = progress;
  return (
    <>
      <p className="text-lg font-bold tabular-nums">
        {t('decks.counts', {
          cards: cardIds.length,
          due: dueCardIds.length,
          count: newCardIds.length,
        })}
      </p>
      <ActionBar>
        <Button
          label={actionLabel}
          variant="primary"
          onActivate={() => openScreen({ kind: 'review-session', deckId })}
        />
      </ActionBar>
    </>
  );
}

interface DeckLinesProps {
  deck: BuiltDeck;
  progress: DeckProgress;
  day: CalendarDay;
}

function DeckLines({ deck, progress, day }: DeckLinesProps) {
  const { t } = useTranslation();
  const { boardStyle } = useAppState();
  const { kind } = selectDeckAction(progress.lines, day, []);
  function openLine(lineName: string | null): void {
    openScreen({ kind: 'line-session', deckId: deck.id, lineName });
  }
  return (
    <div className="flex flex-col gap-5 sideways:grid sideways:grid-cols-[1fr_auto] sideways:items-center sideways:gap-0 sideways:pt-1">
      <p className="text-lg font-bold tabular-nums">
        {t('decks.learned-count', {
          learned: progress.learnedLineCount,
          count: progress.lines.length,
        })}
      </p>
      <ul className="flex flex-col sideways:col-span-2 sideways:row-start-2 sideways:-mt-1">
        {deck.lines.map((line, index) => (
          <li key={line.name}>
            <DeckLineRow
              line={line}
              side={deck.side}
              boardStyle={boardStyle}
              isLearned={progress.lines[index]?.isLearned === true}
              onOpen={openLine}
            />
          </li>
        ))}
      </ul>
      <ActionBar place="held-upright">
        <Button
          label={t(ACTION_LABEL_KEY_BY_KIND[kind])}
          variant="primary"
          onActivate={() => openLine(null)}
        />
      </ActionBar>
    </div>
  );
}

// @FollowsBlueprint organism-table-dispatch
export function DeckPage({ decks, deckId }: AppScreenProps) {
  const { t, i18n } = useTranslation();
  const progress = useTrainerProgress(decks);
  const [shownSection, setShownSection] = useState<DeckSection>('lines');
  const game = useSyncExternalStore(deckGameMachine.subscribe, deckGameMachine.getSnapshot);
  const deck = deckId === null ? null : findDeck(decks, deckId);
  const deckProgress = deck === null ? null : findDeckProgress(progress, deck.id);
  if (deck === null || deckProgress === null) return null;
  const name = selectDeckName(
    i18n.getResource(i18n.language, 'translation', deck.nameKey),
    deck.nameKey,
  );
  if (deck.lines.length === 0) {
    return (
      <div className={PAGE_CLASS}>
        <DeckHeader deck={deck} name={name} />
        <DeckCards progress={deckProgress} actionLabel={t('decks.review')} />
      </div>
    );
  }
  if (shownSection === 'play' && isDeckGameOn(game, deck.id)) {
    return <DeckGame deck={deck} deckName={name} snapshot={game} />;
  }
  const hasTraps = deckProgress.cardIds.length > 0;
  return (
    <div className={PAGE_CLASS}>
      <DeckHeader deck={deck} name={name} />
      <SectionTabs
        tabs={DECK_SECTIONS.filter((section) => section !== 'traps' || hasTraps).map((section) => ({
          id: section,
          label: t(SECTION_LABEL_KEY_BY_SECTION[section]),
        }))}
        selectedId={shownSection}
        ariaLabel={t('decks.sections.aria-label')}
        idPrefix={DECK_TABS_ID}
        onSelect={setShownSection}
      />
      <TabPanel idPrefix={DECK_TABS_ID} tabId="lines" isSelected={shownSection === 'lines'}>
        <DeckLines deck={deck} progress={deckProgress} day={progress.plan.day} />
      </TabPanel>
      {hasTraps ? (
        <TabPanel idPrefix={DECK_TABS_ID} tabId="traps" isSelected={shownSection === 'traps'}>
          <DeckCards progress={deckProgress} actionLabel={t('today.start')} />
        </TabPanel>
      ) : null}
      <TabPanel idPrefix={DECK_TABS_ID} tabId="play" isSelected={shownSection === 'play'}>
        <DeckGameStart deck={deck} />
      </TabPanel>
    </div>
  );
}
