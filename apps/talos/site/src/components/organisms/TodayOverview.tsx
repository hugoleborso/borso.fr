import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SegmentedFilter } from '../molecules/SegmentedFilter';
import { DayHeader } from './DayHeader';
import { DayTodos } from './DayTodos';
import { NextMeeting } from './NextMeeting';
import { PendingLearningsLink } from './PendingLearningsLink';
import { WeekFocus } from './WeekFocus';
import { WeekLoadPanel } from './WeekLoadPanel';

type DayMode = 'today' | 'week';

const DAY_MODES: readonly DayMode[] = ['today', 'week'];

const MODE_LABEL_KEY = { today: 'today.mode.today', week: 'today.mode.week' } as const;

const MODE_BODY: Readonly<Record<DayMode, () => JSX.Element>> = {
  today: DayTodos,
  week: WeekLoadPanel,
};

// @FollowsBlueprint organism-shell
export function TodayOverview(): JSX.Element {
  const { t } = useTranslation();
  const [mode, setMode] = useState<DayMode>('today');
  const ModeBody = MODE_BODY[mode];
  return (
    <div className="flex flex-col gap-3 min-h-[calc(100svh-5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] pb-3">
      <DayHeader />
      <PendingLearningsLink />
      <NextMeeting />
      <SegmentedFilter
        label={t('today.mode.label')}
        options={DAY_MODES.map((value) => ({ value, label: t(MODE_LABEL_KEY[value]) }))}
        selected={mode}
        onSelected={setMode}
      />
      <ModeBody />
      <div className="mt-auto">
        <WeekFocus />
      </div>
    </div>
  );
}
