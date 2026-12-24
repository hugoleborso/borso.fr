import type { NamedPages } from '@domain/markdown-page.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { CommitmentRow } from '../molecules/CommitmentRow';
import { openActionSheet } from '../../lib/action-sheet.hook';
import { useCommitmentSheetActions } from '../../lib/commitment-actions.hook';
import { addDaysToIsoDay, DISPLAY_LOCALE, formatShortDay } from '../../lib/calendar-day.utils';
import { buildPageNamer } from '../../lib/plain-text.core';
import { buildCommitmentHref } from '../../lib/wikilinks.core';
import { type DescribableCommitment, selectCommitmentHeadline } from './commitment-board.core';
import { describeDue, selectDueStatus, selectDueTone } from './todo-list.core';

export interface OpenCommitment extends DescribableCommitment, NamedPages {
  readonly path: string;
  readonly dueDate?: string;
}

export interface OpenCommitmentRowProps {
  readonly commitment: OpenCommitment;
  readonly today: string;
}

function formatDay(isoDay: string): string {
  return formatShortDay(isoDay, DISPLAY_LOCALE);
}

// @FollowsBlueprint organism-mutation-panel
export function OpenCommitmentRow({ commitment, today }: OpenCommitmentRowProps): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const selectSheetActions = useCommitmentSheetActions();
  const href = buildCommitmentHref(commitment.path);
  const headline = selectCommitmentHeadline(commitment, buildPageNamer(commitment.pageTitles));
  const status = selectDueStatus(
    { done: false, dueDate: commitment.dueDate },
    today,
    addDaysToIsoDay(today, 1),
  );
  const dueLabel = describeDue(
    commitment.dueDate,
    status,
    (key, date) => t(key, { date }),
    formatDay,
  );
  return (
    <CommitmentRow
      href={href}
      variant={headline.variant}
      lead={headline.lead}
      text={headline.text}
      {...(dueLabel === null ? {} : { dueLabel, dueTone: selectDueTone(status) })}
      onLongPress={() => {
        openActionSheet({
          title: commitment.title,
          subject: { kind: 'commitment', path: commitment.path },
          actions: selectSheetActions({
            path: commitment.path,
            onOpen: () => void navigate(href),
          }),
        });
      }}
    />
  );
}
