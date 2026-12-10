import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '../atoms/Button';
import { PageTitle } from '../atoms/PageTitle';
import { FocusCandidateCard } from '../molecules/FocusCandidateCard';
import { QueryState } from '../molecules/QueryState';
import { DISPLAY_LOCALE, formatDayAndMonth } from '../../lib/calendar-day.utils';
import { useFocusCandidates, useReplaceFocus } from '../../lib/queries/focus.queries';
import {
  buildFocusItems,
  type FocusSelection,
  readHorizon,
  selectRank,
  selectRequiredCount,
  selectWeekStart,
  toggleCandidate,
} from './focus-choice.core';

const TODAY_PATH = '/';

// @FollowsBlueprint organism-mutation-panel
export function FocusChoice(): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const candidates = useFocusCandidates();
  const replaceFocus = useReplaceFocus();
  const [selection, setSelection] = useState<FocusSelection>([]);
  const [editedHorizons, setEditedHorizons] = useState<ReadonlyMap<number, string>>(new Map());
  const list = candidates.data?.candidates ?? [];
  const requiredCount = selectRequiredCount(list.length);
  const weekStart = selectWeekStart(candidates.data?.generatedAt ?? null);
  const progress = t('focus.choice.progress', { count: selection.length });
  return (
    <div className="flex flex-col h-[calc(100svh-5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))]">
      <PageTitle
        subtitle={
          weekStart === null
            ? progress
            : t('focus.choice.progress-week', {
                progress,
                day: formatDayAndMonth(weekStart, DISPLAY_LOCALE),
              })
        }
      >
        {t('focus.choice.title')}
      </PageTitle>
      {candidates.data === undefined ? (
        <QueryState isPending={candidates.isPending} onRetry={() => void candidates.refetch()} />
      ) : list.length === 0 ? (
        <p className="m-0 py-2 text-body-sm text-ink-muted">{t('focus.choice.empty')}</p>
      ) : (
        <>
          <ul className="flex flex-col gap-2 min-h-0 flex-1 m-0 p-0 list-none overflow-y-auto overscroll-contain">
            {list.map((candidate, index) => {
              return (
                <FocusCandidateCard
                  key={`${String(index)}-${candidate.title}`}
                  title={candidate.title}
                  why={candidate.why}
                  rank={selectRank(selection, index)}
                  horizon={readHorizon(candidate, editedHorizons, index)}
                  horizonLabel={t('focus.choice.horizon')}
                  onToggle={() => setSelection((kept) => toggleCandidate(kept, index))}
                  onHorizonChanged={(horizon) =>
                    setEditedHorizons((edited) => new Map([...edited, [index, horizon]]))
                  }
                />
              );
            })}
          </ul>
          <Button
            variant="primary"
            size="lg"
            className="w-full mt-3 mb-4 shrink-0"
            disabled={selection.length !== requiredCount || replaceFocus.isPending}
            onClick={() => {
              replaceFocus.mutate(
                { items: buildFocusItems(list, selection, editedHorizons) },
                { onSuccess: () => void navigate(TODAY_PATH) },
              );
            }}
          >
            {t('focus.choice.validate')}
          </Button>
        </>
      )}
    </div>
  );
}
