import { useTranslation } from 'react-i18next';
import { ButtonLink } from '../components/atoms/ButtonLink';

// @FollowsBlueprint route-list-page
export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col items-center gap-3 p-4 text-center">
      <p
        aria-hidden="true"
        className="m-0 font-display text-[72px] font-black leading-none text-rust"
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
        className="min-h-0 max-w-full shrink border-2 border-ink object-contain"
      />
      <ButtonLink href="/" variant="primary">
        {t('not-found.home')}
      </ButtonLink>
    </div>
  );
}
