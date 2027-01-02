import { useTranslation } from 'react-i18next';
import { selectRefusalLabelKey } from '../../lib/refusal-label.core';

interface FailureNoteProps {
  readonly failure: unknown;
  readonly refusedValue?: string;
}

// @FollowsBlueprint atom-message-from-a-code
export function FailureNote({ failure, refusedValue }: FailureNoteProps) {
  const { t } = useTranslation();
  if (failure === null) return null;
  return (
    <p role="alert" className="text-sm font-semibold text-brick">
      {t(selectRefusalLabelKey(failure), { value: refusedValue })}
    </p>
  );
}
