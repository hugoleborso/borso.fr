import { type ReactNode, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { listPresent } from '../../lib/optional.utils';
import type { RaceEditionDto, RankedRunnerDto, StationDto } from '../../lib/race.types';
import { Show } from '../atoms/Show';
import { WhenRead } from '../molecules/WhenRead';
import { TabButton } from '../atoms/TabButton';
import { CourseMap } from './CourseMap';
import { ElevationProfile } from './ElevationProfile';

export type CourseView = 'map' | 'elevation' | 'runner';

const VIEW_LABEL_KEY = {
  map: 'course-card.map',
  elevation: 'course-card.elevation',
  runner: 'course-card.runner',
} as const satisfies Readonly<Record<CourseView, string>>;

const COURSE_VIEWS: readonly CourseView[] = ['map', 'elevation'];
const COURSE_VIEWS_WITH_RUNNER: readonly CourseView[] = ['map', 'elevation', 'runner'];

interface CourseCardProps {
  readonly edition: RaceEditionDto;
  readonly ranked: readonly RankedRunnerDto[];
  readonly now: Date;
  readonly stations: readonly StationDto[];
  readonly observedFractions?: ReadonlyMap<string, number>;
  readonly onPickRunner?: (runnerSlug: string) => void;
  readonly runner?: readonly ReactNode[];
  readonly areRunnersRead?: boolean;
  readonly footer: ReactNode;
}

// @FollowsBlueprint organism-presentational
export function CourseCard({
  edition,
  ranked,
  now,
  stations,
  observedFractions,
  onPickRunner,
  runner,
  areRunnersRead = true,
  footer,
}: CourseCardProps) {
  const { t } = useTranslation();
  const idPrefix = useId();
  const [selected, setSelected] = useState<CourseView>('map');
  const views = runner === undefined ? COURSE_VIEWS : COURSE_VIEWS_WITH_RUNNER;
  const panelId = `${idPrefix}-panel`;
  const tabId = (view: CourseView) => `${idPrefix}-tab-${view}`;
  const [showPickedRunner] = listPresent(onPickRunner).map((pick) => (runnerSlug: string) => {
    pick(runnerSlug);
    setSelected('runner');
  });
  return (
    <div className="flex min-h-0 flex-1 flex-col border-2 border-ink bg-card">
      <div
        role="tablist"
        aria-label={t('course-card.label')}
        className="grid shrink-0 auto-cols-fr grid-flow-col border-b-2 border-ink"
      >
        {views.map((view) => (
          <TabButton
            key={view}
            id={tabId(view)}
            panelId={panelId}
            isSelected={view === selected}
            onSelect={() => {
              setSelected(view);
            }}
          >
            {t(VIEW_LABEL_KEY[view])}
          </TabButton>
        ))}
      </div>
      <div
        role="tabpanel"
        id={panelId}
        aria-labelledby={tabId(selected)}
        className="flex min-h-0 flex-1 flex-col"
      >
        <Show when={selected !== 'runner'}>
          <div className="relative min-h-0 flex-1">
            <div className="absolute inset-0">
              <Show when={selected === 'map'}>
                <CourseMap
                  edition={edition}
                  ranked={ranked}
                  now={now}
                  stations={stations}
                  observedFractions={observedFractions}
                  onPickRunner={showPickedRunner}
                />
              </Show>
              <Show when={selected === 'elevation'}>
                <ElevationProfile
                  edition={edition}
                  ranked={ranked}
                  now={now}
                  observedFractions={observedFractions}
                />
              </Show>
            </div>
          </div>
          {footer}
        </Show>
        <Show when={selected === 'runner'}>
          {runner}
          <Show when={runner?.length === 0}>
            <div className="p-3">
              <WhenRead isRead={areRunnersRead}>
                <p className="m-0 text-ink-3">{t('course-card.no-runner')}</p>
              </WhenRead>
            </div>
          </Show>
        </Show>
      </div>
    </div>
  );
}
