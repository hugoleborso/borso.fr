import clsx from 'clsx';
import { type ReactNode, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { RaceEditionDto, RankedRunnerDto, StationDto } from '../../lib/race.types';
import { Show } from '../atoms/Show';
import { TabButton } from '../atoms/TabButton';
import { CourseMap } from './CourseMap';
import { ElevationProfile } from './ElevationProfile';

export type CourseView = 'map' | 'elevation';

export type CourseCardLayout = 'ratio' | 'stretch';

const COURSE_VIEWS: readonly CourseView[] = ['map', 'elevation'];

const VIEW_LABEL_KEY = {
  map: 'course-card.map',
  elevation: 'course-card.elevation',
} as const;

const PANEL_CLASS_BY_LAYOUT: Readonly<Record<CourseCardLayout, string>> = {
  ratio: 'aspect-[640/585]',
  stretch: 'aspect-[640/585] lg:aspect-auto lg:min-h-[420px] lg:flex-1',
};

interface CourseCardProps {
  readonly edition: RaceEditionDto;
  readonly ranked: readonly RankedRunnerDto[];
  readonly now: Date;
  readonly stations: readonly StationDto[];
  readonly observedFractions?: ReadonlyMap<string, number>;
  readonly onPickRunner?: (runnerSlug: string) => void;
  readonly layout: CourseCardLayout;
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
  layout,
  footer,
}: CourseCardProps) {
  const { t } = useTranslation();
  const idPrefix = useId();
  const [selected, setSelected] = useState<CourseView>('map');
  const panelId = `${idPrefix}-panel`;
  const tabId = (view: CourseView) => `${idPrefix}-tab-${view}`;
  return (
    <div className="flex flex-col border-2 border-ink bg-card">
      <div
        role="tablist"
        aria-label={t('course-card.label')}
        className="grid grid-cols-2 border-b-2 border-ink"
      >
        {COURSE_VIEWS.map((view) => (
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
        className={clsx('relative min-h-0 w-full', PANEL_CLASS_BY_LAYOUT[layout])}
      >
        <Show when={selected === 'map'}>
          <CourseMap
            edition={edition}
            ranked={ranked}
            now={now}
            stations={stations}
            observedFractions={observedFractions}
            onPickRunner={onPickRunner}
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
      {footer}
    </div>
  );
}
