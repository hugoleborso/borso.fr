import { useTranslation } from 'react-i18next';
import { listPresent } from '../../lib/optional.utils';
import type { Route } from '../../routes/route.core';
import { RetryNote } from '../molecules/RetryNote';
import { useFirstReadFailure } from './first-read-failure.hook';

interface FirstReadNoteProps {
  readonly route: Route;
}

// @FollowsBlueprint organism-query-owning
export function FirstReadNote({ route }: FirstReadNoteProps) {
  const { t } = useTranslation();
  const { sentenceKey, isReadingAgain, readAgain } = useFirstReadFailure(route);
  return listPresent(sentenceKey).map((key) => (
    <div
      key="first-read"
      data-first-read-failed
      className="mx-auto w-full max-w-[560px] shrink-0 px-5 pt-4 short:pt-1"
    >
      <RetryNote sentence={t(key)} isReadingAgain={isReadingAgain} onReadAgain={readAgain} />
    </div>
  ));
}
