import { useTranslation } from 'react-i18next';
import { TextLink } from '../atoms/TextLink';

const PRIVACY_PATH = '/confidentialite';

// @FollowsBlueprint organism-presentational
export function SiteFooter() {
  const { t } = useTranslation();
  return (
    <footer className="flex items-center border-t-2 border-ink px-5 py-2 md:px-8 print:hidden">
      <TextLink href={PRIVACY_PATH}>{t('footer.privacy')}</TextLink>
    </footer>
  );
}
