import { useTranslation } from 'react-i18next';
import { ButtonLink } from '../components/atoms/ButtonLink';

// @FollowsBlueprint route-list-page
export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 p-4 text-center sm:p-6">
      <p
        aria-hidden="true"
        className="m-0 font-display text-[96px] font-black leading-none text-rust"
      >
        404
      </p>
      <h1 className="m-0 font-display text-[32px] font-black uppercase leading-none">
        {t('not-found.title')}
      </h1>
      <p className="m-0 text-ink-3">{t('not-found.message')}</p>
      <img
        src="/404.jpeg"
        alt={t('not-found.image-alt')}
        className="max-h-[40vh] max-w-full border-2 border-ink object-contain"
      />
      <ButtonLink href="/" variant="primary">
        {t('not-found.home')}
      </ButtonLink>
    </div>
  );
}
