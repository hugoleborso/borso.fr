/** @Feature assistants */

import { useTranslation } from 'react-i18next';
import { getPortraitAddress } from '../../lib/api.client';
import type { SignedInMember } from '../../lib/queries/account.queries';
import type { ConsentDecision } from '../../lib/queries/assistant-grants.queries';
import { Button } from '../atoms/Button';
import { FailureNote } from '../atoms/FailureNote';
import { Portrait } from '../atoms/Portrait';

interface ConsentQuestionProps {
  readonly member: SignedInMember;
  readonly failure: unknown;
  readonly isAnswered: boolean;
  readonly onAnswer: (decision: ConsentDecision) => void;
}

// @FollowsBlueprint organism-presentational
export function ConsentQuestion({ member, failure, isAnswered, onAnswer }: ConsentQuestionProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-auto flex-col gap-4">
      <div className="flex items-center gap-3.5">
        <Portrait pseudo={member.pseudo} photoAddress={getPortraitAddress(member)} />
        <p className="flex min-w-0 flex-col text-sm font-medium">
          {t('consent.account')}{' '}
          <strong className="text-xl leading-tight font-extrabold wrap-anywhere">
            {member.pseudo}
          </strong>
        </p>
      </div>
      <p className="text-[0.9375rem] font-medium text-ink-soft">{t('consent.scope')}</p>
      <FailureNote failure={failure} />
      <span className="mt-auto grid gap-2 lg:mt-4">
        <Button
          size="lg"
          disabled={isAnswered}
          onClick={() => {
            onAnswer('allow');
          }}
        >
          {t('consent.allow')}
        </Button>
        <Button
          variant="quiet"
          disabled={isAnswered}
          onClick={() => {
            onAnswer('deny');
          }}
        >
          {t('consent.refuse')}
        </Button>
      </span>
    </div>
  );
}
