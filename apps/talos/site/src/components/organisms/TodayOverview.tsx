import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScreenFrame } from '../atoms/ScreenFrame';
import { SegmentedFilter } from '../molecules/SegmentedFilter';
import { DayHeader } from './DayHeader';
import { DayTodos } from './DayTodos';
import { NextMeeting } from './NextMeeting';
import { PendingLearningsLink } from './PendingLearningsLink';
import { WeekFocus } from './WeekFocus';
import { WeekLoadPanel } from './WeekLoadPanel';

type DayMode = 'today' | 'week' | 'focus';

const DAY_MODES: readonly DayMode[] = ['today', 'week', 'focus'];

const MODE_LABEL_KEY = {
  today: 'today.mode.today',
  week: 'today.mode.week',
  focus: 'today.mode.focus',
} as const;

function TodayBody(): JSX.Element {
  return (
    <>
      <PendingLearningsLink />
      <NextMeeting />
      <DayTodos />
    </>
  );
}

const MODE_BODY: Readonly<Record<DayMode, () => JSX.Element>> = {
  today: TodayBody,
  week: WeekLoadPanel,
  focus: WeekFocus,
};

// @FollowsBlueprint organism-screen-that-cannot-scroll
export function TodayOverview(): JSX.Element {
  const { t } = useTranslation();
  const [mode, setMode] = useState<DayMode>('today');
  const ModeBody = MODE_BODY[mode];
  return (
    <ScreenFrame className="gap-3 pb-3 short:gap-1.5">
      <DayHeader />
      <SegmentedFilter
        label={t('today.mode.label')}
        options={DAY_MODES.map((value) => ({ value, label: t(MODE_LABEL_KEY[value]) }))}
        selected={mode}
        onSelected={setMode}
      />
      <ModeBody />
    </ScreenFrame>
  );
}
