import { type FocusItem, isFocusOverloaded, RECOMMENDED_FOCUS_ITEMS } from '@domain/focus.core';
import { useForm } from '@tanstack/react-form';
import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '../atoms/Button';
import { Input } from '../atoms/Input';
import { Notice } from '../atoms/Notice';
import { PageTitle } from '../atoms/PageTitle';
import { Spinner } from '../atoms/Spinner';
import { FocusCandidateCard } from '../molecules/FocusCandidateCard';
import { QueryState } from '../molecules/QueryState';
import { DISPLAY_LOCALE, formatDayAndMonth } from '../../lib/calendar-day.utils';
import { useFocus, useFocusCandidates, useReplaceFocus } from '../../lib/queries/focus.queries';
import {
  addOwnCandidate,
  buildChoiceList,
  buildFocusItems,
  canValidateSelection,
  editHorizon,
  type FocusCandidateShape,
  type FocusChoices,
  NO_FOCUS_CHOICES,
  readHorizon,
  readOwnTitle,
  selectKeptCandidates,
  selectRank,
  selectReadsPhase,
  selectWeekStart,
  toggleCandidate,
} from './focus-choice.core';

const TODAY_PATH = '/';

// @FollowsBlueprint organism-mutation-panel
export function FocusChoice(): JSX.Element {
  const { t } = useTranslation();
  const focus = useFocus();
  const candidates = useFocusCandidates();
  const readsPhase = selectReadsPhase([focus, candidates]);
  if (readsPhase === 'first-load') {
    return (
      <div>
        <PageTitle>{t('focus.choice.title')}</PageTitle>
        <div className="py-6 flex justify-center">
          <Spinner label={t('common.loading')} />
        </div>
      </div>
    );
  }
  const haveReadsLoaded = readsPhase === 'loaded';
  return (
    <FocusChoiceForm
      currentItems={focus.data?.items ?? []}
      candidates={candidates.data?.candidates ?? []}
      generatedAt={candidates.data?.generatedAt ?? null}
      isCurrentFocusUnknown={focus.data === undefined}
      isRetrying={readsPhase === 'retrying'}
      onRetry={
        haveReadsLoaded
          ? null
          : () => {
              const failedReads = [focus, candidates].filter((read) => read.isError);
              for (const read of failedReads) void read.refetch();
            }
      }
    />
  );
}

interface FocusChoiceFormProps {
  readonly currentItems: readonly FocusItem[];
  readonly candidates: readonly FocusCandidateShape[];
  readonly generatedAt: string | null;
  readonly isCurrentFocusUnknown: boolean;
  readonly isRetrying: boolean;
  readonly onRetry: (() => void) | null;
}

function FocusChoiceForm({
  currentItems,
  candidates,
  generatedAt,
  isCurrentFocusUnknown,
  isRetrying,
  onRetry,
}: FocusChoiceFormProps): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const replaceFocus = useReplaceFocus();
  const [ownItems, setOwnItems] = useState<readonly FocusCandidateShape[]>([]);
  const [choices, setChoices] = useState<FocusChoices>(NO_FOCUS_CHOICES);
  const [editedHorizons, setEditedHorizons] = useState<ReadonlyMap<string, string>>(new Map());
  const list = buildChoiceList({ currentItems, candidates, ownItems });
  const kept = selectKeptCandidates(list, currentItems, choices);
  const ownItemForm = useForm({
    defaultValues: { title: '' },
    onSubmit: ({ value, formApi }) => {
      const ownTitle = readOwnTitle(list, value.title);
      if (ownTitle === null) return;
      const added = addOwnCandidate(ownItems, choices, kept, ownTitle);
      setOwnItems(added.ownItems);
      setChoices(added.choices);
      formApi.reset();
    },
  });
  const isOverloaded = isFocusOverloaded(kept.length);
  const weekStart = selectWeekStart(generatedAt);
  const progress = t('focus.choice.progress', {
    count: kept.length,
    recommended: RECOMMENDED_FOCUS_ITEMS,
  });
  return (
    <div className="flex flex-col h-[calc(100svh-5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))]">
      <PageTitle
        subtitle={
          <>
            <span className={isOverloaded ? 'text-danger font-bold' : undefined}>{progress}</span>
            {weekStart === null
              ? null
              : t('focus.choice.week', { day: formatDayAndMonth(weekStart, DISPLAY_LOCALE) })}
          </>
        }
      >
        {t('focus.choice.title')}
      </PageTitle>
      {onRetry === null ? null : (
        <div className="mb-3 shrink-0">
          <QueryState isPending={isRetrying} onRetry={onRetry} />
        </div>
      )}
      {list.length === 0 && onRetry === null ? (
        <p className="m-0 py-2 text-body-sm text-ink-muted">{t('focus.choice.empty')}</p>
      ) : null}
      <ul className="flex flex-col gap-2 min-h-0 flex-1 m-0 p-0 list-none overflow-y-auto overscroll-contain">
        {list.map((candidate) => (
          <FocusCandidateCard
            key={candidate.title}
            title={candidate.title}
            why={candidate.why}
            rank={selectRank(kept, candidate.title)}
            horizon={readHorizon(candidate, editedHorizons)}
            horizonLabel={t('focus.choice.horizon')}
            onToggle={() => setChoices(toggleCandidate(choices, kept, candidate.title))}
            onHorizonChanged={(horizon) =>
              setEditedHorizons((edited) => editHorizon(edited, candidate, horizon))
            }
          />
        ))}
      </ul>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void ownItemForm.handleSubmit();
        }}
        className="flex items-center gap-2 mt-3 shrink-0"
      >
        <ownItemForm.Field name="title">
          {(field) => (
            <Input
              value={field.state.value}
              onChange={(event) => field.handleChange(event.target.value)}
              placeholder={t('focus.choice.own-placeholder')}
              aria-label={t('focus.choice.own-placeholder')}
              className="min-w-0 flex-1"
            />
          )}
        </ownItemForm.Field>
        <ownItemForm.Subscribe selector={(state) => state.values.title}>
          {(title) => (
            <Button type="submit" variant="secondary" disabled={readOwnTitle(list, title) === null}>
              {t('focus.choice.own-add')}
            </Button>
          )}
        </ownItemForm.Subscribe>
      </form>
      {isOverloaded ? (
        <div className="mt-3 shrink-0">
          <Notice tone="danger">
            {t('focus.choice.overloaded', {
              count: kept.length,
              recommended: RECOMMENDED_FOCUS_ITEMS,
            })}
          </Notice>
        </div>
      ) : null}
      <Button
        variant="primary"
        size="lg"
        className="w-full mt-3 mb-4 shrink-0"
        disabled={isCurrentFocusUnknown || !canValidateSelection(kept) || replaceFocus.isPending}
        onClick={() => {
          replaceFocus.mutate(
            { items: buildFocusItems(kept, editedHorizons) },
            { onSuccess: () => void navigate(TODAY_PATH) },
          );
        }}
      >
        {t('focus.choice.validate')}
      </Button>
    </div>
  );
}
