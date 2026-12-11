import { useTranslation } from 'react-i18next';
import { ErrorText } from '../components/atoms/ErrorText';
import { MonoNote } from '../components/atoms/MonoNote';
import { Show } from '../components/atoms/Show';
import { PageHeading } from '../components/atoms/PageHeading';
import { listPresent } from '../lib/optional.utils';
import { useCurrentWaiver } from '../lib/queries/registration.queries';

const SHORT_HASH_LENGTH = 12;

// @FollowsBlueprint route-list-page
export function WaiverPage() {
  const { t } = useTranslation();
  const waiver = useCurrentWaiver();

  return (
    <div className="mx-auto flex w-full max-w-[680px] flex-col gap-[18px] px-5 pt-[22px] pb-7">
      <PageHeading eyebrow={t('waiver.eyebrow')} title={t('waiver.title')} />
      <Show when={waiver.isError}>
        <ErrorText>{t('waiver.unavailable')}</ErrorText>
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
    </div>
  );
}
