import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActionBar, type ActionBarPlace } from '@/components/atoms/ActionBar';
import { Button } from '@/components/atoms/Button';
import { BuildStep } from '@/components/atoms/BuildStep';
import { Card } from '@/components/atoms/Card';
import { CountUp } from '@/components/atoms/CountUp';
import { DisplayTitle } from '@/components/atoms/DisplayTitle';
import { Icon, type IconName } from '@/components/atoms/Icon';
import { SectionTabs } from '@/components/atoms/SectionTabs';
import { TabPanel } from '@/components/atoms/TabPanel';
import { TrainingFigure } from '@/components/atoms/TrainingFigure';
import { TrainingGoalMeter } from '@/components/atoms/TrainingGoalMeter';
import { TrainingProgress } from '@/components/atoms/TrainingProgress';
import type { ValueByFlag } from '@/lib/componentTable.types';
import type { TextRef } from '@/training/training-card.types';
import type { TrainingSnapshot } from '@/training/training-machine.types';
import {
  countRecalled,
  listProgressMarks,
  selectGoalPercent,
  selectSummaryTier,
  type SummaryTier,
} from '@/training/training-view.core';
import type { BoardThemeId } from '@/theme/boardThemes.utils';
import { TrainingMissedRow } from './TrainingMissedRow';

interface TrainingSummaryProps {
  coach: ReactNode;
  snapshot: TrainingSnapshot;
  boardStyle: BoardThemeId;
  readText: (ref: TextRef) => string;
  onAgain: () => void;
  onDone: () => void;
}

type SummarySection = 'result' | 'missed';

const SUMMARY_TABS_ID = 'training-summary';

const SUMMARY_SECTIONS = ['result', 'missed'] as const satisfies readonly SummarySection[];

const SECTION_LABEL_KEY_BY_SECTION = {
  result: 'training.summary.sections.result',
  missed: 'training.summary.missed',
} as const satisfies Record<SummarySection, string>;

const FIELD_CLASS =
  'flex flex-col min-h-0 -mx-4 roomy:mx-0 roomy:rounded-card shadow-card animate-summary-in';

const FIELD_CLASS_BY_TIER: Record<SummaryTier, string> = {
  perfect: FIELD_CLASS + ' bg-summary-perfect text-on-summary-perfect',
  good: FIELD_CLASS + ' bg-summary-good text-on-summary-good',
  practice: FIELD_CLASS + ' bg-summary-practice text-on-summary-practice',
};

const SUMMARY_CLASS =
  'flex flex-1 flex-col gap-4 short:gap-2 min-h-0 [&>[role=tabpanel]]:min-h-0 short:[&>[role=tabpanel]]:gap-2 ' +
  'with-offer:sideways:gap-1 with-offer:sideways:[&>[role=tabpanel]]:gap-1';

const FIGURES_CLASS =
  'flex flex-col gap-5 min-h-0 px-4 py-6 short:gap-3 short:py-3 roomy:px-8 ' +
  'sideways:grid sideways:grid-cols-[2fr_3fr] sideways:items-center sideways:gap-x-6 sideways:gap-y-1 sideways:py-1.5 with-offer:sideways:py-0';

const PROGRESS_CLASS =
  'flex shrink-0 flex-col gap-4 short:gap-2 short:pb-2.5 sideways:grid sideways:grid-cols-2 sideways:items-end sideways:gap-x-6';

// @FollowsBlueprint component-lookup-table
const ACTIONS_PLACE_BY_MISSED: ValueByFlag<ActionBarPlace> = { true: 'held', false: 'inline' };

const ICON_BY_TIER: Record<SummaryTier, IconName> = {
  perfect: 'trophy',
  good: 'star',
  practice: 'target',
};

const TITLE_KEY_BY_TIER = {
  perfect: 'training.summary.title.perfect',
  good: 'training.summary.title.good',
  practice: 'training.summary.title.practice',
} as const satisfies Record<SummaryTier, string>;

// @FollowsBlueprint molecule-presentational
export function TrainingSummary({
  coach,
  snapshot,
  boardStyle,
  readText,
  onAgain,
  onDone,
}: TrainingSummaryProps) {
  const { t } = useTranslation();
  const [shownSection, setShownSection] = useState<SummarySection>('result');
  const hasMissed = snapshot.missedAnswers.length > 0;
  const recalledCount = countRecalled(snapshot);
  const tier = selectSummaryTier(recalledCount, snapshot.cardCount);
  const { points, goal } = snapshot.dailyGoal;
  function writeGain(gained: number): string {
    return t('training.gain', { points: gained });
  }

  function writeGoal(counted: number): string {
    return t('training.goal.value', { points: counted, goal });
  }

  const resultFigures = (
    <>
      <section className={FIELD_CLASS_BY_TIER[tier]}>
        <div className={FIGURES_CLASS}>
          <div className="flex flex-col items-center min-h-0 sideways:row-span-2">{coach}</div>
          <div className="flex items-center gap-3">
            <span className="shrink-0 animate-combo-leap sideways:[&_svg]:size-10">
              <Icon name={ICON_BY_TIER[tier]} size="huge" />
            </span>
            <BuildStep order={2}>
              <DisplayTitle text={t(TITLE_KEY_BY_TIER[tier])} size="celebration" />
            </BuildStep>
          </div>
          <dl className="grid grid-cols-3 gap-3">
            <BuildStep order={4}>
              <TrainingFigure
                value={t('training.summary.share', {
                  recalled: recalledCount,
                  total: snapshot.cardCount,
                })}
                label={t('training.summary.recalled')}
              />
            </BuildStep>
            <BuildStep order={5}>
              <TrainingFigure
                value={<CountUp value={snapshot.points} startFrom={0} format={writeGain} />}
                label={t('training.summary.points')}
              />
            </BuildStep>
            <BuildStep order={6}>
              <TrainingFigure
                value={t('training.summary.combo-value', { combo: snapshot.bestCombo })}
                label={t('training.summary.combo')}
              />
            </BuildStep>
          </dl>
        </div>
      </section>
      <div className={PROGRESS_CLASS}>
        <BuildStep order={7}>
          <TrainingProgress marks={listProgressMarks(snapshot)} />
        </BuildStep>
        <BuildStep order={8}>
          <TrainingGoalMeter
            label={t('training.goal.label')}
            value={
              <CountUp value={points} startFrom={points - snapshot.points} format={writeGoal} />
            }
            percent={selectGoalPercent(points, goal)}
          />
        </BuildStep>
      </div>
    </>
  );

  return (
    <div className={SUMMARY_CLASS} data-one-screen={shownSection === 'result' ? '' : undefined}>
      {hasMissed ? (
        <>
          <div className="pt-3 short:pt-2 with-offer:sideways:pt-0">
            <SectionTabs
              tabs={SUMMARY_SECTIONS.map((section) => ({
                id: section,
                label: t(SECTION_LABEL_KEY_BY_SECTION[section]),
              }))}
              selectedId={shownSection}
              ariaLabel={t('training.summary.sections.aria-label')}
              idPrefix={SUMMARY_TABS_ID}
              onSelect={setShownSection}
            />
          </div>
          <TabPanel
            idPrefix={SUMMARY_TABS_ID}
            tabId="result"
            isSelected={shownSection === 'result'}
          >
            {resultFigures}
          </TabPanel>
          <TabPanel
            idPrefix={SUMMARY_TABS_ID}
            tabId="missed"
            isSelected={shownSection === 'missed'}
          >
            <div className="pb-2">
              <Card>
                <ul aria-label={t('training.summary.missed')} className="flex flex-col">
                  {snapshot.missedAnswers.map((missed) => (
                    <TrainingMissedRow
                      key={missed.card.cardId}
                      missed={missed}
                      boardStyle={boardStyle}
                      readText={readText}
                    />
                  ))}
                </ul>
              </Card>
            </div>
          </TabPanel>
        </>
      ) : (
        resultFigures
      )}
      <ActionBar place={ACTIONS_PLACE_BY_MISSED[`${hasMissed}`]}>
        <Button label={t('training.summary.done')} onActivate={onDone} />
        <Button label={t('training.summary.again')} variant="primary" onActivate={onAgain} />
      </ActionBar>
    </div>
  );
}
