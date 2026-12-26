import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DisplayTitle } from '@/components/atoms/DisplayTitle';
import { SectionTabs } from '@/components/atoms/SectionTabs';
import { TabPanel } from '@/components/atoms/TabPanel';
import { ProgressLevel } from '@/components/molecules/ProgressLevel';
import { usePlayedGames } from '@/games/played-games.store';
import { useLevel } from '@/ratings/skill-ratings.hook';
import { useTrainerStatistics } from '@/review/trainer-statistics.hook';
import { ProgressMemory } from './ProgressMemory';
import { ProgressOpenings } from './ProgressOpenings';
import { ProgressSkills } from './ProgressSkills';
import type { AppScreenProps } from './screen.types';

type ProgressSection = 'openings' | 'skills' | 'memory' | 'level';

const PROGRESS_TABS_ID = 'progress';

const PROGRESS_SECTIONS = [
  'openings',
  'skills',
  'memory',
  'level',
] as const satisfies readonly ProgressSection[];

const SECTION_LABEL_KEY_BY_SECTION = {
  openings: 'progress.sections.openings',
  skills: 'progress.sections.skills',
  memory: 'progress.sections.memory',
  level: 'progress.sections.level',
} as const satisfies Record<ProgressSection, string>;

const HEADER_CLASS =
  'flex flex-col gap-4 short:gap-2 sideways:flex-row sideways:items-center sideways:gap-5 sideways:[&>[role=tablist]]:flex-1';

/**
 * @Blueprint organism-table-dispatch
 * @BlueprintName Organism Dispatching Through A Table
 * @BlueprintUsage Use for a screen region that owns state and has to choose which child renders the body.
 * @BlueprintDescription Holds the one piece of local state the region owns, reads the rest from the shared store, and picks both the body and its matching control by indexing two tables with the same mode key, so the pair can never fall out of step. The body is given `key={buildSessionKey(...)}`, so a change of mode, side, selection or scope remounts it and restarts the machine it drives, which is the alternative to an effect that pushes the new scope into a running machine.
 */
export function ProgressScreen({ decks }: AppScreenProps) {
  const { t } = useTranslation();
  const statistics = useTrainerStatistics(decks);
  const { total, level } = useLevel();
  const hasGames = usePlayedGames().length > 0;
  const [shownSection, setShownSection] = useState<ProgressSection>('openings');
  return (
    <div className="flex flex-col gap-4 short:gap-2 w-full max-w-xl mx-auto">
      <div className={HEADER_CLASS}>
        <DisplayTitle text={t('progress.title')} size="screen" />
        <SectionTabs
          tabs={PROGRESS_SECTIONS.map((section) => ({
            id: section,
            label: t(SECTION_LABEL_KEY_BY_SECTION[section]),
          }))}
          selectedId={shownSection}
          ariaLabel={t('progress.sections.aria-label')}
          idPrefix={PROGRESS_TABS_ID}
          onSelect={setShownSection}
        />
      </div>
      <TabPanel
        idPrefix={PROGRESS_TABS_ID}
        tabId="openings"
        isSelected={shownSection === 'openings'}
      >
        <ProgressOpenings hasGames={hasGames} />
      </TabPanel>
      <TabPanel idPrefix={PROGRESS_TABS_ID} tabId="skills" isSelected={shownSection === 'skills'}>
        <ProgressSkills />
      </TabPanel>
      <TabPanel idPrefix={PROGRESS_TABS_ID} tabId="memory" isSelected={shownSection === 'memory'}>
        <ProgressMemory decks={decks} statistics={statistics} />
      </TabPanel>
      <TabPanel idPrefix={PROGRESS_TABS_ID} tabId="level" isSelected={shownSection === 'level'}>
        <ProgressLevel total={total} level={level} streakDays={statistics.streakDays} />
      </TabPanel>
    </div>
  );
}
