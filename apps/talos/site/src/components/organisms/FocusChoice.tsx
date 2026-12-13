import { type FocusItem, isFocusOverloaded, RECOMMENDED_FOCUS_ITEMS } from '@domain/focus.core';
import { useForm } from '@tanstack/react-form';
import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '../atoms/Button';
import { Input } from '../atoms/Input';
import { Notice } from '../atoms/Notice';
import { PageTitle } from '../atoms/PageTitle';
import { FocusCandidateCard } from '../molecules/FocusCandidateCard';
import { QueryState } from '../molecules/QueryState';
import { DISPLAY_LOCALE, formatDayAndMonth } from '../../lib/calendar-day.utils';
import { useFocus, useFocusCandidates, useReplaceFocus } from '../../lib/queries/focus.queries';
import {
  addOwnCandidate,
  buildChoiceList,
  buildFocusItems,
  canValidateSelection,
  type FocusCandidateShape,
  type FocusSelection,
  readHorizon,
  readOwnTitle,
  selectInitialSelection,
  selectRank,
  selectWeekStart,
  toggleCandidate,
} from './focus-choice.core';

const TODAY_PATH = '/';

// @FollowsBlueprint organism-mutation-panel
export function FocusChoice(): JSX.Element {
  const { t } = useTranslation();
  const focus = useFocus();
  const candidates = useFocusCandidates();
  if (focus.isPending || candidates.isPending) {
    return (
      <div>
        <PageTitle>{t('focus.choice.title')}</PageTitle>
        <QueryState isPending onRetry={() => undefined} />
      </div>
    );
  }
  const failedQueries = [focus, candidates].filter((query) => query.isError);
  return (
    <FocusChoiceForm
      key={failedQueries.length}
      currentItems={focus.data?.items ?? []}
      candidates={candidates.data?.candidates ?? []}
      generatedAt={candidates.data?.generatedAt ?? null}
      isCurrentFocusUnknown={focus.data === undefined}
      onRetry={
        failedQueries.length === 0
          ? null
          : () => {
              for (const query of failedQueries) void query.refetch();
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
  readonly onRetry: (() => void) | null;
}

function FocusChoiceForm({
  currentItems,
  candidates,
  generatedAt,
  isCurrentFocusUnknown,
  onRetry,
}: FocusChoiceFormProps): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const replaceFocus = useReplaceFocus();
  const [list, setList] = useState<FocusCandidateShape[]>(() =>
    buildChoiceList(currentItems, candidates),
  );
  const [selection, setSelection] = useState<FocusSelection>(() =>
    selectInitialSelection(currentItems.length),
  );
  const [editedHorizons, setEditedHorizons] = useState<ReadonlyMap<number, string>>(new Map());
  const ownItemForm = useForm({
    defaultValues: { title: '' },
    onSubmit: ({ value, formApi }) => {
      const ownTitle = readOwnTitle(list, value.title);
      if (ownTitle === null) return;
      const added = addOwnCandidate(list, selection, ownTitle);
      setList(added.list);
      setSelection(added.selection);
      formApi.reset();
    },
  });
  const isOverloaded = isFocusOverloaded(selection.length);
  const weekStart = selectWeekStart(generatedAt);
  const progress = t('focus.choice.progress', {
    count: selection.length,
    recommended: RECOMMENDED_FOCUS_ITEMS,
  });
  return (
    <div className="flex flex-col h-[calc(100svh-5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))]">
      <PageTitle
        subtitle={
          <>
            <span className={isOverloaded ? 'text-danger font-semibold' : undefined}>
              {progress}
            </span>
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
          <QueryState isPending={false} onRetry={onRetry} />
        </div>
      )}
      {list.length === 0 && onRetry === null ? (
        <p className="m-0 py-2 text-body-sm text-ink-muted">{t('focus.choice.empty')}</p>
      ) : null}
      <ul className="flex flex-col gap-2 min-h-0 flex-1 m-0 p-0 list-none overflow-y-auto overscroll-contain">
        {list.map((candidate, index) => (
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
              count: selection.length,
              recommended: RECOMMENDED_FOCUS_ITEMS,
            })}
          </Notice>
        </div>
      ) : null}
      <Button
        variant="primary"
        size="lg"
        className="w-full mt-3 mb-4 shrink-0"
        disabled={
          isCurrentFocusUnknown || !canValidateSelection(selection) || replaceFocus.isPending
        }
        onClick={() => {
          replaceFocus.mutate(
            { items: buildFocusItems(list, selection, editedHorizons) },
            { onSuccess: () => void navigate(TODAY_PATH) },
          );
        }}
      >
        {t('focus.choice.validate')}
      </Button>
    </div>
  );
}
