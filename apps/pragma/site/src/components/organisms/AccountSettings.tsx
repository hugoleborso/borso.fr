/** @Feature auth */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import {
  ACCOUNT_SECTION_PARAM,
  ACCOUNT_SECTIONS,
  type AccountSection,
  readAccountSection,
} from '../../routes/account/account-page.core';
import { Card } from '../atoms/Card';
import type { IconName } from '../atoms/Icon';
import { LanguageSwitcher } from '../molecules/LanguageSwitcher';
import { PageHeader } from '../molecules/PageHeader';
import { SectionTabs } from '../molecules/SectionTabs';
import { CalendarFeedCard } from './CalendarFeedCard';
import { ContactDetailsCard } from './ContactDetailsCard';
import { NotificationSettings } from './NotificationSettings';
import { PasswordChangeAction } from './PasswordChangeAction';
import { SignedInMemberCard } from './SignedInMemberCard';
import { SignInSettings } from './SignInSettings';

const SECTION_LABEL_KEY = {
  profile: 'account.sections.profile',
  'sign-in': 'account.sections.signIn',
  calendar: 'account.sections.calendar',
  notifications: 'account.sections.notifications',
  language: 'account.sections.language',
} as const satisfies Readonly<Record<AccountSection, string>>;
const SECTION_ICON = {
  profile: 'user',
  'sign-in': 'fingerprint',
  calendar: 'calendar',
  notifications: 'bolt',
  language: 'text',
} as const satisfies Readonly<Record<AccountSection, IconName>>;

function LanguageSection(): JSX.Element {
  return (
    <Card className="p-4 sm:p-6">
      <LanguageSwitcher />
    </Card>
  );
}

function ProfileSection(): JSX.Element {
  return (
    <>
      <SignedInMemberCard />
      <ContactDetailsCard />
      <PasswordChangeAction />
    </>
  );
}

interface SectionContentProps {
  readonly pinnedArea: HTMLElement | null;
}

const SECTION_CONTENT: Readonly<
  Record<AccountSection, (props: SectionContentProps) => JSX.Element>
> = {
  profile: ProfileSection,
  'sign-in': SignInSettings,
  calendar: CalendarFeedCard,
  notifications: NotificationSettings,
  language: LanguageSection,
};

// @FollowsBlueprint organism-presentational
export function AccountSettings(): JSX.Element {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const section = readAccountSection(searchParams.get(ACCOUNT_SECTION_PARAM));
  const [pinnedArea, setPinnedArea] = useState<HTMLElement | null>(null);
  const Content = SECTION_CONTENT[section];
  return (
    <section className="flex max-w-[640px] flex-col gap-3 px-4 py-4 sm:px-9 sm:py-7 short-screen:gap-2 short-screen:py-2 low-phone:gap-1.5 low-phone:py-1 low-phone-with-strip:pt-1.5 low-phone-with-strip:pb-0">
      <PageHeader
        back={{ to: '/band', label: t('band.title') }}
        title={t('account.title')}
        className="mb-0 sm:mb-0 lg:mb-0"
        isTightOnLowPhone
      >
        <SectionTabs
          label={t('account.sections.label')}
          tabs={ACCOUNT_SECTIONS.map((option) => ({
            value: option,
            label: t(SECTION_LABEL_KEY[option]),
            icon: SECTION_ICON[option],
          }))}
          value={section}
          layout="stacked"
          onChange={(next) => setSearchParams({ [ACCOUNT_SECTION_PARAM]: next }, { replace: true })}
        />
        <div ref={setPinnedArea} />
      </PageHeader>
      <Content pinnedArea={pinnedArea} />
    </section>
  );
}
