import { useTranslation } from 'react-i18next';
import { listPresent } from '../../lib/optional.utils';
import { useCurrentWaiver } from '../../lib/queries/registration.queries';
import { MonoNote } from '../atoms/MonoNote';
import { Show } from '../atoms/Show';
import { RetryNote } from '../molecules/RetryNote';
import { isFirstReadFailed } from './first-read-failure.core';

const SHORT_HASH_LENGTH = 12;

// @FollowsBlueprint organism-query-owning
export function WaiverText() {
  const { t } = useTranslation();
  const waiver = useCurrentWaiver();

  return (
    <>
      <Show when={isFirstReadFailed(waiver)}>
        <RetryNote
          sentence={t('waiver.unavailable')}
          isReadingAgain={waiver.isFetching}
          onReadAgain={() => {
            void waiver.refetch();
          }}
        />
      </Show>
      {listPresent(waiver.data?.waiver).map((current) => (
        <article key={current.version} className="flex flex-col gap-4">
          <MonoNote tracking="wide">
            {t('waiver.version', {
              version: current.version,
              hash: current.sha256.slice(0, SHORT_HASH_LENGTH),
            })}
          </MonoNote>
          <div
            lang="fr"
            className="whitespace-pre-line border-2 border-ink bg-bg-elev p-4 text-[15px] leading-relaxed"
          >
            {current.text}
          </div>
          <details className="border-2 border-line bg-bg-elev p-4">
            <summary className="min-h-11 cursor-pointer font-mono text-[12px] font-semibold uppercase">
              {t('waiver.translation-title')}
            </summary>
            <p className="m-0 mt-2 font-mono text-[12px] text-ink-3">
              {t('waiver.translation-note')}
            </p>
            <div lang="en" className="mt-3 whitespace-pre-line text-[14px] leading-relaxed">
              {t('waiver.translation')}
            </div>
          </details>
        </article>
      ))}
    </>
  );
}
