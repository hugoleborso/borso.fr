import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '../atoms/Card';
import { Icon } from '../atoms/Icon';
import { PageTitle } from '../atoms/PageTitle';
import { SectionTitle } from '../atoms/SectionTitle';
import { BackLink } from '../molecules/BackLink';
import { EmptyState } from '../molecules/EmptyState';
import { QueryState } from '../molecules/QueryState';
import { useBirthdays } from '../../lib/queries/birthdays.queries';
import { BirthdayList } from './BirthdayList';

// @FollowsBlueprint organism-query-owning
export function RelationsBoard(): JSX.Element {
  const { t } = useTranslation();
  const birthdays = useBirthdays();
  return (
    <>
      <BackLink to="/" label={t('common.back')} />
      <PageTitle>{t('relations.title')}</PageTitle>
      {birthdays.data === undefined ? (
        <QueryState isPending={birthdays.isPending} onRetry={() => void birthdays.refetch()} />
      ) : (
        <section>
          <SectionTitle trailing={<Icon name="cake" size={18} className="text-ink-muted" />}>
            {t('relations.birthdays')}
          </SectionTitle>
          <Card padding="none" className="px-1">
            <BirthdayList birthdays={birthdays.data.birthdays} />
            {birthdays.data.birthdays.length === 0 ? (
              <EmptyState icon="cake" label={t('relations.empty')} />
            ) : null}
          </Card>
        </section>
      )}
    </>
  );
}
