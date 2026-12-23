import type { JSX } from 'react';
import { ButtonLink } from '../atoms/ButtonLink';
import { FailureSentence } from './FailureSentence';
import { useStepBackTo } from './step-back.hook';

export interface NotFoundNoticeProps {
  readonly message: string | null;
  readonly error?: unknown;
  readonly backTo: string;
  readonly backLabel: string;
}

// @FollowsBlueprint molecule-presentational
export function NotFoundNotice({
  message,
  error,
  backTo,
  backLabel,
}: NotFoundNoticeProps): JSX.Element {
  const stepBackToParent = useStepBackTo(backTo);
  return (
    <section className="px-4 sm:px-9 py-4 sm:py-7 flex flex-col items-start gap-4">
      {message === null ? null : (
        <FailureSentence error={error} className="text-ink">
          {message}
        </FailureSentence>
      )}
      <ButtonLink to={backTo} replace onClick={stepBackToParent} variant="primary" icon="chevL">
        {backLabel}
      </ButtonLink>
    </section>
  );
}
