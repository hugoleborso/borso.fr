import { clientRegistrationSchema } from '../../api/src/oauth/oauth.schema';
import { type Answer, type Api, memberIdAt, pseudoAt, times } from './month.fixture';

export const CLIENT_NAME_LENGTH =
  clientRegistrationSchema.shape.client_name.unwrap().maxLength ?? 0;

export const TEAM: Answer<Api['members']['$get']> = {
  members: [
    ...times(14, (index) => ({
      id: memberIdAt(index),
      pseudo: pseudoAt(index),
      goalPoints: 600,
      isAdmin: index < 3,
      photoVersion: null,
      isFirstAdmin: index === 0,
    })),
  ],
};

export const TEAM_MEMBER_NAME = pseudoAt(4);

export const GRANTS: Answer<Api['assistant-grants']['$get']> = {
  grants: [
    ...times(12, (index) => ({
      id: `grant-${String(index + 1)}`,
      clientName: `Claude ${String(index + 1)}`,
      createdAt: '2027-01-03T10:00:00.000Z',
    })),
  ],
};

export const CONSENT: Answer<Api['oauth']['consent']['$get']> = {
  clientName: 'Claude',
  pseudo: pseudoAt(0),
};
