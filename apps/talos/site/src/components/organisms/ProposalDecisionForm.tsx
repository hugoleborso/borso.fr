import { useForm } from '@borso/shared/form/form';
import type { PageTitles } from '@domain/markdown-page.core';
import { MAXIMUM_DECISION_COMMENT_LENGTH } from '@domain/proposal.core';
import type { JSX } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { BottomButtons } from '../atoms/BottomButtons';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { ScrollingList } from '../atoms/ScrollingList';
import { Textarea } from '../atoms/Textarea';
import { type ContentTab, ContentTabs } from '../molecules/ContentTabs';
import { nameLinkedPages } from '../../lib/plain-text.core';
import {
  buildDecisionPayload,
  type DecisionChoice,
  type DecisionPayload,
} from './proposal-board.core';

const REFUSED: DecisionChoice = { decision: 'refusee' };
const decisionFormSchema = z.object({
  comment: z.string().trim().max(MAXIMUM_DECISION_COMMENT_LENGTH),
});

export interface ProposalDecisionFormProps {
  readonly slug: string;
  readonly tabs: readonly ContentTab[];
  readonly options: readonly string[];
  readonly pageTitles: PageTitles | undefined;
  readonly isPending: boolean;
  readonly startsCommenting: boolean;
  readonly onDecided: (payload: DecisionPayload) => void;
}

// @FollowsBlueprint organism-form
export function ProposalDecisionForm({
  slug,
  tabs,
  options,
  pageTitles,
  isPending,
  startsCommenting,
  onDecided,
}: ProposalDecisionFormProps): JSX.Element {
  const { t } = useTranslation();
  const [isCommenting, setIsCommenting] = useState(startsCommenting);
  const form = useForm({
    defaultValues: { comment: '' },
    onSubmitMeta: REFUSED,
    validators: { onSubmit: decisionFormSchema },
    onSubmit: ({ value, meta }) => onDecided(buildDecisionPayload(meta, value.comment)),
  });
  const commentId = `decision-comment-${slug}`;
  const hasOptions = options.length > 0;
  const decide = (choice: DecisionChoice): void => {
    void form.handleSubmit(choice);
  };
  const choicesTab: ContentTab = {
    value: 'choices',
    label: t('proposals.choices'),
    content: (
      <ScrollingList className="flex flex-col gap-2 *:shrink-0">
        {options.map((option) => (
          <li key={option}>
            <Button
              variant="primary"
              className="w-full px-2 py-1 text-center leading-tight wrap-anywhere"
              // eslint-disable-next-line borso/row-waits-for-itself -- the options answer one proposal, and it takes one answer
              disabled={isPending}
              onClick={() => decide({ decision: 'acceptee', option })}
            >
              {nameLinkedPages(option, pageTitles)}
            </Button>
          </li>
        ))}
      </ScrollingList>
    ),
  };
  return (
    <div className="flex flex-col gap-3 min-h-0 flex-auto short:gap-2">
      <ContentTabs
        tabs={hasOptions ? [...tabs, choicesTab] : tabs}
        cover={
          isCommenting ? (
            <div className="flex flex-col min-h-0 flex-auto">
              <label htmlFor={commentId} className="sr-only">
                {t('proposals.comment')}
              </label>
              <form.Field name="comment">
                {(field) => (
                  <Textarea
                    id={commentId}
                    rows={4}
                    className="min-h-20 flex-auto"
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                )}
              </form.Field>
            </div>
          ) : null
        }
        onCoverClosed={() => setIsCommenting(false)}
      />
      <BottomButtons className="flex items-center justify-end">
        <Button
          variant="quiet"
          size="icon"
          className="mr-auto"
          aria-label={t('proposals.comment')}
          aria-expanded={isCommenting}
          onClick={() => setIsCommenting((isOpen) => !isOpen)}
        >
          <Icon name="comment" size={20} />
        </Button>
        <Button variant="secondary" disabled={isPending} onClick={() => decide(REFUSED)}>
          {t('proposals.refuse')}
        </Button>
        {hasOptions ? null : (
          <Button
            variant="primary"
            disabled={isPending}
            onClick={() => decide({ decision: 'acceptee' })}
          >
            <Icon name="check" size={18} />
            {t('proposals.accept')}
          </Button>
        )}
      </BottomButtons>
    </div>
  );
}
