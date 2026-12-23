// @FollowsBlueprint core-lookup-table
export const PRIVACY_SECTIONS = [
  {
    titleKey: 'privacy.stored.title',
    itemKeys: [
      'privacy.stored.google-account',
      'privacy.stored.runner-details',
      'privacy.stored.registration',
      'privacy.stored.race',
      'privacy.stored.session',
      'privacy.stored.follows',
      'privacy.stored.alerts',
      'privacy.stored.browser',
      'privacy.stored.logs',
    ],
  },
  {
    titleKey: 'privacy.purposes.title',
    itemKeys: [
      'privacy.purposes.account',
      'privacy.purposes.runner-details',
      'privacy.purposes.registration',
      'privacy.purposes.race',
      'privacy.purposes.alerts',
      'privacy.purposes.logs',
    ],
  },
  {
    titleKey: 'privacy.recipients.title',
    itemKeys: [
      'privacy.recipients.organisers',
      'privacy.recipients.public',
      'privacy.recipients.team',
      'privacy.recipients.error-reports',
      'privacy.recipients.browser-services',
    ],
  },
  {
    titleKey: 'privacy.hosting.title',
    itemKeys: ['privacy.hosting.aws'],
  },
  {
    titleKey: 'privacy.never.title',
    itemKeys: ['privacy.never.sale', 'privacy.never.advertising', 'privacy.never.tracking'],
  },
  {
    titleKey: 'privacy.rights.title',
    itemKeys: ['privacy.rights.request'],
  },
] as const;
