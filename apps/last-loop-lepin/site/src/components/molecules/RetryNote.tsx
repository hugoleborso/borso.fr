import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { ErrorText } from '../atoms/ErrorText';

interface RetryNoteProps {
  readonly sentence: string;
  readonly isReadingAgain: boolean;
  readonly onReadAgain: () => void;
}

// @FollowsBlueprint molecule-presentational
export function RetryNote({ sentence, isReadingAgain, onReadAgain }: RetryNoteProps) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center justify-between gap-3">
      <ErrorText className="min-w-0 flex-1">{sentence}</ErrorText>
      <Button size="small" disabled={isReadingAgain} onClick={onReadAgain}>
        {t('common.action.retry')}
      </Button>
    </div>
  );
}
