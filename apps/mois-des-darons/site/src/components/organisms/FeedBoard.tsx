/** @Feature successes */

import type { CompetitionPhase } from '@domain/competition.types';
import { useTranslation } from 'react-i18next';
import { formatWeekday } from '../../lib/day-label.utils';
import type { SignedInMember } from '../../lib/queries/account.queries';
import type { Success } from '../../lib/queries/successes.queries';
import type { TaskChoice } from '../../lib/task-choice.core';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { PageBody } from '../atoms/PageBody';
import { EmptyState } from '../molecules/EmptyState';
import { PageHeader } from '../molecules/PageHeader';
import { SuccessRow } from '../molecules/SuccessRow';
import {
  findOpenedSuccess,
  groupByDay,
  selectEmptyLook,
  selectLeadId,
  selectSuccessActions,
} from './feed-board.core';
import { ProofSheet } from './ProofSheet';

const ACTIONS = {
  tasks: { icon: 'tasks', key: 'declare.open-tasks' },
  declare: { icon: 'done', key: 'screen.declare' },
} as const;

interface FeedBoardProps {
  readonly member: SignedInMember;
  readonly phase: CompetitionPhase;
  readonly successes: readonly Success[];
  readonly choices: readonly TaskChoice[];
  readonly openedId: string | null;
  readonly isRefusing: boolean;
  readonly onOpen: (successId: string) => void;
  readonly onRefuse: (successId: string) => void;
  readonly onClose: () => void;
  readonly onDeclareAgain: (taskId: string) => void;
  readonly onLeave: (screen: keyof typeof ACTIONS) => void;
}

// @FollowsBlueprint organism-presentational
export function FeedBoard({
  member,
  phase,
  successes,
  choices,
  openedId,
  isRefusing,
  onOpen,
  onRefuse,
  onClose,
  onDeclareAgain,
  onLeave,
}: FeedBoardProps) {
  const { t } = useTranslation();
  const reader = { memberId: member.id, isAdmin: member.isAdmin, phase, choices };
  const opened = findOpenedSuccess(successes, openedId, reader);
  const empty = selectEmptyLook(phase);
  const leadId = selectLeadId(successes);

  if (successes.length === 0) {
    const { next } = empty;
    return (
      <EmptyState icon="feed" title={t(empty.title)}>
        {next === null ? null : (
          <Button
            onClick={() => {
              onLeave(next);
            }}
          >
            <Icon name={ACTIONS[next].icon} />
            {t(ACTIONS[next].key)}
          </Button>
        )}
      </EmptyState>
    );
  }
  return (
    <PageBody>
      <PageHeader title={t('screen.feed')} />
      <div className="flex flex-col lg:grid lg:auto-rows-[5.5rem] lg:grid-flow-dense lg:grid-cols-2 xl:grid-cols-3 lg:gap-5">
        {groupByDay(successes).map(({ day, successes: declared }) => (
          <section key={day} aria-labelledby={day} className="lg:contents">
            <h2
              id={day}
              className="sticky top-0 z-10 bg-ink px-5 py-2.5 text-[0.9375rem] font-bold text-paper lg:sr-only"
            >
              {formatWeekday(day)}
            </h2>
            <ul className="lg:contents">
              {declared.map((success) => {
                const actions = selectSuccessActions(success, reader);
                return (
                  <SuccessRow
                    key={success.id}
                    success={success}
                    day={day}
                    isLead={success.id === leadId}
                    onOpen={onOpen}
                    onRefuse={actions.canRefuse ? onRefuse : undefined}
                    onDeclareAgain={actions.canDeclareAgain ? onDeclareAgain : undefined}
                  />
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {opened === null ? null : (
        <ProofSheet
          success={opened}
          canRefuse={selectSuccessActions(opened, reader).canRefuse}
          isRefusing={isRefusing}
          onRefuse={onRefuse}
          onClose={onClose}
        />
      )}
    </PageBody>
  );
}
