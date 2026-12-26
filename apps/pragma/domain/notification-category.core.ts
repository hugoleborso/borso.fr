// @FollowsBlueprint core-lookup-table
export const NOTIFICATION_CATEGORIES = [
  'takes',
  'take_comments',
  'songs',
  'sessions',
  'setlists',
  'streak',
] as const;

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];
