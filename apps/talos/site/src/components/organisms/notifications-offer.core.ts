export type NotificationPermissionState = 'default' | 'granted' | 'denied';

export type NotificationOffer = 'unsupported' | 'offer' | 'denied' | 'enabled';

// @FollowsBlueprint core-view-intent
export function selectNotificationOffer(
  isSupported: boolean,
  permission: NotificationPermissionState,
  isSubscribed: boolean,
): NotificationOffer {
  if (!isSupported) return 'unsupported';
  if (permission === 'denied') return 'denied';
  return permission === 'granted' && isSubscribed ? 'enabled' : 'offer';
}
