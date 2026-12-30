import { Suspense, use, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/atoms/Card';
import { DisplayTitle } from '@/components/atoms/DisplayTitle';
import { SectionTabs } from '@/components/atoms/SectionTabs';
import { Select } from '@/components/atoms/Select';
import { TabPanel } from '@/components/atoms/TabPanel';
import { ToggleSlider } from '@/components/atoms/ToggleSlider';
import { GameAnalysisPanel } from '@/components/molecules/GameAnalysisPanel';
import { GameImportForm } from '@/components/molecules/GameImportForm';
import {
  FILTER_KEY_BY_TIME_CLASS,
  SITE_KEY_BY_SITE,
} from '@/components/molecules/game-labels.core';
import { GameList } from '@/components/molecules/GameList';
import { TrainingLinkRow } from '@/components/molecules/TrainingLinkRow';
import { readGameAnalysesRequest, useGameAnalyses } from '@/games/game-analyses.store';
import { analyseNextGames, stopGameAnalysis } from '@/games/game-analysis.setup';
import { useGameAnalysisProgress } from '@/games/game-analysis.store';
import { refreshRecentGames, startGameImport, stopGameImport } from '@/games/game-import.setup';
import { useGameImport } from '@/games/game-import.store';
import {
  type GamesSection,
  filterGames,
  selectRecalledCardIds,
  listTimeClassCounts,
  selectAnalysisOffer,
  selectShownSection,
  toTimeClassFilter,
} from '@/games/game-list.core';
import {
  keepGameListFilter,
  leaveGameList,
  readGameListFilter,
} from '@/games/game-list-place.store';
import type { GameSite, PlayedGame } from '@/games/played-game.types';
import { readPlayedGamesRequest, usePlayedGames } from '@/games/played-games.store';
import { useReplayableAnalyses } from '@/games/replayable-analyses.hook';
import type { ValueByFlag } from '@/lib/componentTable.types';
import { useSessionStart } from '@/lib/session-start.hook';
import { openScreen } from '@/navigation/navigation.store';
import { readReviewLogRequest, useReviewLog } from '@/review/review-log.store';
import { setPlayerName, useAppState } from '@/state/appState';

const GAMES_TABS_ID = 'games';

const GAMES_SECTIONS = ['list', 'import'] as const satisfies readonly GamesSection[];

const SECTION_LABEL_KEY_BY_SECTION = {
  list: 'games.sections.list',
  import: 'games.sections.import',
} as const satisfies Record<GamesSection, string>;

// @FollowsBlueprint component-lookup-table
const SITE_BY_IS_LICHESS: ValueByFlag<GameSite> = { true: 'lichess', false: 'chesscom' };

const SHORT_FIRST_IMPORT_CLASS =
  'short:gap-2 shorter:gap-1.5 shorter:[&>[role=tabpanel]]:gap-1.5 short:-mb-6 short:[&_form]:py-1';

const FORM_BESIDE_THE_REST_CLASS =
  'sideways:grid-cols-2 sideways:grid-rows-[auto_auto_1fr] sideways:gap-x-6 sideways:max-w-none ' +
  'sideways:[&>[role=tabpanel]>:last-child]:col-start-2 sideways:[&>[role=tabpanel]>:last-child]:row-start-1 sideways:[&>[role=tabpanel]>:last-child]:row-span-3';

const FIRST_IMPORT_CLASS =
  'grid gap-4 w-full max-w-xl mx-auto [&>[role=tabpanel]]:contents [&>[role=tabpanel]>button]:justify-self-start ' +
  SHORT_FIRST_IMPORT_CLASS +
  ' ' +
  FORM_BESIDE_THE_REST_CLASS;

// @FollowsBlueprint component-lookup-table
const SCREEN_CLASS_BY_GAMES: ValueByFlag<string> = {
  true:
    'flex flex-col gap-4 shorter:gap-2 shorter:[&>[role=tabpanel]]:gap-2 [[data-band]~main_&]:shorter:pt-1 w-full max-w-xl mx-auto ' +
    'shorter:grid shorter:grid-cols-[auto_1fr] shorter:items-center shorter:gap-x-3 shorter:[&>[role=tabpanel]]:col-span-2 shorter:[&>[role=tabpanel]]:min-w-0',
  false: FIRST_IMPORT_CLASS,
};

function openOpeningResults(): void {
  openScreen({ kind: 'progress' });
}

function openGame(gameId: string): void {
  leaveGameList();
  openScreen({ kind: 'game', gameId });
}

interface GamesProps {
  games: readonly PlayedGame[];
}

function SiteImport({ site, games }: GamesProps & { site: GameSite }) {
  const { playerNames } = useAppState();
  const storedCount = useMemo(
    () => games.filter((game) => game.site === site).length,
    [games, site],
  );
  return (
    <GameImportForm
      site={site}
      playerName={playerNames[site]}
      progress={useGameImport(site)}
      storedCount={storedCount}
      onSaveName={setPlayerName}
      onImport={(chosenSite) => void startGameImport(chosenSite)}
      onStop={stopGameImport}
    />
  );
}

function GamesAnalysis({ games }: GamesProps) {
  const analyses = useGameAnalyses();
  const offer = useMemo(() => selectAnalysisOffer(games, analyses), [games, analyses]);
  return (
    <GameAnalysisPanel
      offer={offer}
      progress={useGameAnalysisProgress()}
      onAnalyse={() => void analyseNextGames()}
      onStop={stopGameAnalysis}
    />
  );
}

function FilteredGames({ games }: GamesProps) {
  const { t } = useTranslation();
  const { boardStyle } = useAppState();
  const { events } = useReviewLog();
  const analyses = useReplayableAnalyses();
  const [timeClass, setTimeClass] = useState(readGameListFilter);
  const shownGames = useMemo(() => filterGames(games, timeClass), [games, timeClass]);
  const recalledCardIds = useMemo(() => selectRecalledCardIds(events), [events]);
  const analysisByGameId = useMemo(
    () => new Map(analyses.map((analysis) => [analysis.id, analysis])),
    [analyses],
  );
  return (
    <>
      <Select
        value={timeClass}
        ariaLabel={t('games.time-class.label')}
        options={listTimeClassCounts(games).map((counted) => ({
          value: counted.timeClass,
          label: t(FILTER_KEY_BY_TIME_CLASS[counted.timeClass], { count: counted.count }),
        }))}
        onSelect={(value) => {
          const chosen = toTimeClassFilter(value);
          keepGameListFilter(chosen);
          setTimeClass(chosen);
        }}
      />
      <Card>
        <GameList
          games={shownGames}
          analysisByGameId={analysisByGameId}
          recalledCardIds={recalledCardIds}
          boardStyle={boardStyle}
          onOpen={openGame}
        />
      </Card>
    </>
  );
}

function KnownGames({ games }: GamesProps) {
  const { t } = useTranslation();
  return (
    <>
      <div className="flex flex-col gap-5 shorter:grid shorter:grid-cols-2 shorter:gap-2 shorter:[&>:only-child]:col-span-2">
        <GamesAnalysis games={games} />
        <Card>
          <TrainingLinkRow
            icon="progress"
            label={t('games.opening-results')}
            onOpen={openOpeningResults}
          />
        </Card>
      </div>
      <Suspense fallback={<p role="status">{t('games.loading')}</p>}>
        <FilteredGames games={games} />
      </Suspense>
    </>
  );
}

// @FollowsBlueprint organism-presentational
export function GamesScreen() {
  const { t } = useTranslation();
  use(readPlayedGamesRequest());
  use(readGameAnalysesRequest());
  use(readReviewLogRequest());
  const games = usePlayedGames();
  const hasGames = games.length > 0;
  const [section, setSection] = useState<GamesSection>(hasGames ? 'list' : 'import');
  const [importedSite, setImportedSite] = useState<GameSite>('chesscom');
  useSessionStart(() => {
    if (hasGames) void refreshRecentGames(new Date());
  });
  const isImportShown = selectShownSection(games.length, section) === 'import';
  return (
    <div className={SCREEN_CLASS_BY_GAMES[`${hasGames}`]}>
      <DisplayTitle text={t('games.title')} size="screen" />
      {hasGames ? (
        <SectionTabs
          tabs={GAMES_SECTIONS.map((id) => ({ id, label: t(SECTION_LABEL_KEY_BY_SECTION[id]) }))}
          selectedId={section}
          ariaLabel={t('games.sections.aria-label')}
          idPrefix={GAMES_TABS_ID}
          onSelect={setSection}
        />
      ) : (
        <p className="text-lg leading-snug">{t('games.welcome')}</p>
      )}
      {hasGames ? (
        <TabPanel idPrefix={GAMES_TABS_ID} tabId="list" isSelected={!isImportShown}>
          <KnownGames games={games} />
        </TabPanel>
      ) : null}
      <TabPanel idPrefix={GAMES_TABS_ID} tabId="import" isSelected={isImportShown}>
        <ToggleSlider
          isOn={importedSite === 'lichess'}
          onToggle={(isLichess) => setImportedSite(SITE_BY_IS_LICHESS[`${isLichess}`])}
          leftLabel={t(SITE_KEY_BY_SITE.chesscom)}
          rightLabel={t(SITE_KEY_BY_SITE.lichess)}
          ariaLabel={t('games.import.site')}
        />
        <SiteImport key={importedSite} site={importedSite} games={games} />
      </TabPanel>
    </div>
  );
}
