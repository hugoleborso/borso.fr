import { bandChangeApi } from '../api.client';
import type { BandChangeRequests } from '../band/change-runner.setup';
import { readSubject } from './change-request-body.core';

// @FollowsBlueprint query-band-change
export const ACCOUNT_CHANGE_REQUESTS = {
  setNotificationPreference: {
    written: 'notifications',
    send: async (change) =>
      await bandChangeApi.api.notifications.preferences.$put(
        { json: readSubject(change, 'notificationPreferences').row },
        change.options,
      ),
  },
  revokeAssistantGrant: {
    written: 'assistant-grants',
    send: async (change) =>
      await bandChangeApi.api['assistant-grants'][':grantId'].$delete(
        { param: { grantId: readSubject(change, 'assistantGrants').id } },
        change.options,
      ),
  },
} as const satisfies BandChangeRequests;
