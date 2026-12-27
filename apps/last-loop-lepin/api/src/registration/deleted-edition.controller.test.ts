import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePushSender } from '@borso/shared/notifications/web-push';
import { z } from 'zod';
import {
  holdWritesToTable,
  openConnectionsForConcurrentRequests,
  organiserSessionCookie,
  runSecondWhileFirstWaitsOnHold,
  truncateAllTables,
} from '../../../test/database-utils';
import { readSentNotifications, stubPushService, subscribeDevice } from '../../../test/push-utils';
import {
  postJson,
  REGISTRATION_EDITION,
  seedRegistrationEdition,
  SHOTGUN_OPENS_AT,
  signInRunner,
} from '../../../test/registration-utils';
import { createApp } from '../app';
import { getDatabase } from '../database/client';
import { getEditionSettings, seedEditionSettings } from '../edition/edition-settings.service';
import { removeSetupEdition } from '../edition/edition-removal.service';
import { runnersTable } from '../runner/runner.schema';
import {
  editionParticipantClaimsTable,
  paymentReferenceClaimsTable,
  shotgunRequestsTable,
  teamMembersTable,
  teamsTable,
  waiverAcceptancesTable,
} from './registration.schema';
import { CURRENT_WAIVER_VERSION } from './waiver-text.core';

const HOUR_MS = 3_600_000;
const AFTER_OPENING = new Date(SHOTGUN_OPENS_AT.getTime() + 1_000);
const SOLO = { editionSlug: REGISTRATION_EDITION, kind: 'solo' };
const RELAY = { editionSlug: REGISTRATION_EDITION, kind: 'relay', teamName: 'Les Lacs' };

const ownClickSchema = z.object({
  registration: z.object({ requestId: z.string(), paymentReference: z.string() }),
});
const unclaimedClickSchema = z.object({
  unclaimedRequest: z.object({ requestId: z.string(), claimToken: z.string() }),
});

type Send = () => Promise<Response>;

const DELETIONS: readonly {
  readonly moment: string;
  readonly sendAround: (send: Send) => Promise<Response>;
}[] = [
  {
    moment: 'once it is deleted',
    sendAround: async (send) => {
      await removeSetupEdition(REGISTRATION_EDITION);
      return await send();
    },
  },
  {
    moment: 'while it is being deleted',
    sendAround: async (send) => {
      await openConnectionsForConcurrentRequests();
      const [, answer] = await runSecondWhileFirstWaitsOnHold(
        holdWritesToTable('runners'),
        async () => {
          await removeSetupEdition(REGISTRATION_EDITION);
        },
        send,
      );
      return answer;
    },
  },
];

async function readRegistrationRows() {
  const database = getDatabase();
  return {
    requests: await database.select().from(shotgunRequestsTable),
    claims: await database.select().from(editionParticipantClaimsTable),
    references: await database.select().from(paymentReferenceClaimsTable),
    teams: await database.select().from(teamsTable),
    members: await database.select().from(teamMembersTable),
    waivers: await database.select().from(waiverAcceptancesTable),
  };
}

// @FollowsBlueprint test-back-e2e
describe('a deleted edition', () => {
  const app = createApp();

  beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
  });

  afterAll(() => {
    vi.useRealTimers();
  });

  beforeEach(async () => {
    vi.setSystemTime(AFTER_OPENING);
    await truncateAllTables();
    await seedRegistrationEdition({ soloSeats: 3, relaySeats: 1 });
  });

  afterEach(() => {
    usePushSender(null);
  });

  async function clickAs(name: string, body: Record<string, unknown> = SOLO) {
    const cookie = await signInRunner(app, name);
    const answer = await postJson(app, '/api/shotgun-requests', cookie, body);
    return { cookie, ...ownClickSchema.parse(await answer.json()).registration };
  }

  async function clickSignedOut() {
    const answer = await postJson(app, '/api/shotgun-requests', '', SOLO);
    return unclaimedClickSchema.parse(await answer.json()).unclaimedRequest;
  }

  async function seedPeople() {
    return {
      holder: await clickAs('camille'),
      captain: await clickAs('nina', RELAY),
      unclaimed: await clickSignedOut(),
      newcomer: await signInRunner(app, 'louis'),
      organiser: await organiserSessionCookie(),
    };
  }

  type People = Awaited<ReturnType<typeof seedPeople>>;

  const WRITES: readonly {
    readonly write: string;
    readonly send: (people: People) => Promise<Response>;
  }[] = [
    {
      write: 'a signed-in click',
      send: async ({ newcomer }) => await postJson(app, '/api/shotgun-requests', newcomer, SOLO),
    },
    {
      write: 'a signed-out click',
      send: async () => await postJson(app, '/api/shotgun-requests', '', SOLO),
    },
    {
      write: 'the claim of a signed-out click',
      send: async ({ newcomer, unclaimed: { requestId, claimToken } }) =>
        await postJson(app, `/api/shotgun-requests/${requestId}/claim`, newcomer, { claimToken }),
    },
    {
      write: 'a runner joining a team',
      send: async ({ newcomer, captain }) =>
        await postJson(app, `/api/teams/${captain.paymentReference}/members`, newcomer),
    },
    {
      write: 'a declared transfer',
      send: async ({ holder }) =>
        await postJson(app, '/api/me/registration/transfer-declared', holder.cookie, {
          editionSlug: REGISTRATION_EDITION,
        }),
    },
    {
      write: 'a signed waiver',
      send: async ({ holder }) =>
        await postJson(app, '/api/me/waiver', holder.cookie, {
          editionSlug: REGISTRATION_EDITION,
          textVersion: CURRENT_WAIVER_VERSION,
        }),
    },
    {
      write: 'a withdrawal by the runner',
      send: async ({ holder }) =>
        await postJson(app, '/api/me/registration/withdraw', holder.cookie, {
          editionSlug: REGISTRATION_EDITION,
        }),
    },
    {
      write: 'a withdrawal by an organiser',
      send: async ({ holder, organiser }) =>
        await postJson(app, `/api/admin/registrations/${holder.requestId}/withdrawn`, organiser),
    },
    {
      write: 'a payment',
      send: async ({ holder, organiser }) =>
        await postJson(app, `/api/admin/registrations/${holder.requestId}/paid`, organiser),
    },
  ];

  describe.each(DELETIONS)('$moment', ({ sendAround }) => {
    it.each(WRITES)('refuses $write and writes nothing', async ({ send }) => {
      const people = await seedPeople();
      const before = await readRegistrationRows();

      const answer = await sendAround(async () => await send(people));

      expect(await answer.json()).toEqual({ error: 'edition-not-found', opensAt: null });
      expect(answer.status).toBe(404);
      expect(await readRegistrationRows()).toEqual(before);
      expect(await getDatabase().select().from(runnersTable)).toEqual([]);
    });

    it('records a refund and touches no other entry, whatever the handover would do', async () => {
      const organiser = await organiserSessionCookie();
      const paid = await clickAs('camille');
      await postJson(app, `/api/admin/registrations/${paid.requestId}/paid`, organiser);
      vi.setSystemTime(new Date(AFTER_OPENING.getTime() + 1_000));
      await clickAs('overdue');
      vi.setSystemTime(new Date(AFTER_OPENING.getTime() + 2_000));
      await clickSignedOut();
      vi.setSystemTime(new Date(AFTER_OPENING.getTime() + 3_000));
      const waiting = await clickAs('waiting');
      await subscribeDevice(app, 2, { cookie: waiting.cookie });
      vi.setSystemTime(new Date(AFTER_OPENING.getTime() + 73 * HOUR_MS));
      await clickAs('released', RELAY);
      const settings = await getEditionSettings(REGISTRATION_EDITION);
      await seedEditionSettings({ ...settings, relaySeats: 0 }, new Date());
      const before = await readRegistrationRows();
      const push = stubPushService();

      const answer = await sendAround(
        async () =>
          await postJson(app, `/api/admin/registrations/${paid.requestId}/refunded`, organiser),
      );

      expect(answer.status).toBe(200);
      const after = await readRegistrationRows();
      const isRefunded = ({ id }: { readonly id: string }) => id === paid.requestId;
      expect(after.requests.find(isRefunded)).toMatchObject({ paymentStatus: 'refunded' });
      expect({
        ...after,
        requests: after.requests.filter((request) => !isRefunded(request)),
      }).toEqual({
        ...before,
        requests: before.requests.filter((request) => !isRefunded(request)),
      });
      expect(readSentNotifications(push)).toEqual([]);
    });
  });
});
