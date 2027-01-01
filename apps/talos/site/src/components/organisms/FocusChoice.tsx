import type { PageTitles } from '@domain/markdown-page.core';
import { type FocusItem, focusTitleSchema, RECOMMENDED_FOCUS_ITEMS } from '@domain/focus.core';
import { useForm } from '@borso/shared/form/form';
import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '../atoms/Button';
import { Input } from '../atoms/Input';
import { PageTitle } from '../atoms/PageTitle';
import { ScreenFrame } from '../atoms/ScreenFrame';
import { ScrollingList } from '../atoms/ScrollingList';
import { Spinner } from '../atoms/Spinner';
import { FocusCandidateCard } from '../molecules/FocusCandidateCard';
import { QueryState } from '../molecules/QueryState';
import { DISPLAY_LOCALE, formatDayAndMonth } from '../../lib/calendar-day.utils';
import { readTitleText } from '../../lib/plain-text.core';
import {
  useFocusCandidates,
  useReplaceFocus,
  useStoredFocus,
} from '../../lib/queries/focus.queries';
import {
  addOwnCandidate,
  buildChoiceList,
  buildFocusItems,
  describeFocusForm,
  editHorizon,
  type FocusCandidateShape,
  type FocusChoices,
  NO_FOCUS_CHOICES,
  readHorizon,
  selectKeptCandidates,
  selectOwnTitleRefusal,
  selectRank,
  selectReadsPhase,
  selectWeekStart,
  toggleCandidate,
} from './focus-choice.core';

const TODAY_PATH = '/';
const ROOM_CLASS_NAME = [
  '[--room:clamp(0.125rem,calc((var(--screen-frame-height)-var(--content))/var(--shares)),0.75rem)]',
  '[--content:25.75rem] short:[--content:23.625rem] [--shares:13]',
  'has-[[data-load-failed]]:[--content:28.375rem] short:has-[[data-load-failed]]:[--content:25.875rem]',
  'has-[[data-load-failed]]:[--shares:14]',
  '[&>header]:pt-[calc(var(--room)*4/3)] [&>header]:pb-[calc(var(--room)*5/3)]',
].join(' ');

// @FollowsBlueprint organism-mutation-panel
export function FocusChoice(): JSX.Element {
  const { t } = useTranslation();
  const focus = useStoredFocus();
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
      pageTitles={{ ...focus.data?.pageTitles, ...candidates.data?.pageTitles }}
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
  readonly pageTitles: PageTitles;
  readonly generatedAt: string | null;
  readonly isCurrentFocusUnknown: boolean;
  readonly isRetrying: boolean;
  readonly onRetry: (() => void) | null;
}

function FocusChoiceForm({
  currentItems,
  candidates,
  pageTitles,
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
      const added = addOwnCandidate(ownItems, choices, kept, value.title.trim());
      setOwnItems(added.ownItems);
      setChoices(added.choices);
      formApi.reset();
    },
  });
  const { isOverloaded, isEmptyNoteShown, canValidate } = describeFocusForm({
    list,
    kept,
    isReadMissing: onRetry !== null,
    isCurrentFocusUnknown,
    isSending: replaceFocus.isPending,
  });
  const weekStart = selectWeekStart(generatedAt);
  const progress = t('focus.choice.progress', {
    count: kept.length,
    recommended: RECOMMENDED_FOCUS_ITEMS,
  });
  return (
    <ScreenFrame className={ROOM_CLASS_NAME}>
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
        <div className="mb-(--room) shrink-0">
          <QueryState layout="row" isPending={isRetrying} onRetry={onRetry} />
        </div>
      )}
      {isEmptyNoteShown ? (
        <p className="m-0 py-2 text-body-sm text-ink-muted">{t('focus.choice.empty')}</p>
      ) : null}
      <ScrollingList className="flex flex-col flex-1 gap-[calc(var(--room)*2/3)] *:shrink-0">
        {list.map((candidate) => (
          <FocusCandidateCard
            key={candidate.title}
            title={readTitleText(candidate.title, pageTitles)}
            why={candidate.why === null ? null : readTitleText(candidate.why, pageTitles)}
            rank={selectRank(kept, candidate.title)}
            horizon={readHorizon(candidate, editedHorizons)}
            horizonLabel={t('focus.choice.horizon')}
            onToggle={() => setChoices(toggleCandidate(choices, kept, candidate.title))}
            onHorizonChanged={(horizon) =>
              setEditedHorizons((edited) => editHorizon(edited, candidate, horizon))
            }
          />
        ))}
      </ScrollingList>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void ownItemForm.handleSubmit();
        }}
        className="flex items-center gap-2 mt-(--room) shrink-0"
      >
        <ownItemForm.Field
          name="title"
          validators={{
            onChange: focusTitleSchema,
            onSubmit: ({ value }) => {
              const refusal = selectOwnTitleRefusal(list, value);
              return refusal === null ? undefined : t(refusal);
            },
          }}
        >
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
        <Button type="submit" variant="secondary">
          {t('focus.choice.own-add')}
        </Button>
      </form>
      <Button
        variant="primary"
        size="lg"
        className="w-full mt-(--room) mb-[calc(var(--room)*4/3)] shrink-0 short:mb-0"
        disabled={!canValidate}
        onClick={() => {
          replaceFocus.mutate(
            { items: buildFocusItems(kept, editedHorizons) },
            { onSuccess: () => void navigate(TODAY_PATH) },
          );
        }}
      >
        {t('focus.choice.validate')}
      </Button>
    </ScreenFrame>
  );
}
