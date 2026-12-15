import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { readSessionAccount, rejectForeignOrigin, requireAccount } from '../auth/auth.middleware';
import {
  claimInputSchema,
  editionSlugInputSchema,
  profileInputSchema,
  requestIdParamSchema,
  shotgunRequestInputSchema,
  teamCodeParamSchema,
  unclaimedLookupInputSchema,
  waiverInputSchema,
} from './registration.schema';
import {
  acceptWaiver,
  answerInvalidInput,
  answerRegistrationError,
  declareTransferSent,
  findMyRegistration,
  getCurrentWaiver,
  getMyProfile,
  getPublicRegistrationSettings,
  getTeamByCode,
  joinTeam,
  replaceMyProfile,
  withdrawMyRegistration,
} from './registration.service';
import { claimShotgunRequest, lookUpUnclaimedRequests } from './shotgun-claim.service';
import { requestSeat, requestSeatWithoutAccount } from './shotgun-request.service';

// @FollowsBlueprint controller-public-router
const editionRegistrationRouter = new Hono().get('/:slug/registration', async (context) => {
  try {
    const registration = await getPublicRegistrationSettings(context.req.param('slug'), new Date());
    return context.json({ registration });
  } catch (error) {
    const refusal = answerRegistrationError(error);
    return context.json(refusal.body, refusal.status);
  }
});

// @FollowsBlueprint controller-public-router
const registrationRouter = new Hono()
  .get('/waiver/current', (context) => context.json({ waiver: getCurrentWaiver() }))
  .get('/me/profile', requireAccount, async (context) => {
    const profile = await getMyProfile(context.get('accountId'));
    return context.json({ profile });
  })
  .put(
    '/me/profile',
    requireAccount,
    zValidator('json', profileInputSchema, answerInvalidInput),
    async (context) => {
      const profile = await replaceMyProfile(
        context.get('accountId'),
        context.req.valid('json'),
        new Date(),
      );
      return context.json({ profile });
    },
  )
  .post(
    '/shotgun-requests',
    rejectForeignOrigin,
    zValidator('json', shotgunRequestInputSchema, answerInvalidInput),
    async (context) => {
      try {
        const account = await readSessionAccount(context);
        if (account === null) {
          const unclaimedRequest = await requestSeatWithoutAccount(
            context.req.valid('json'),
            new Date(),
          );
          return context.json({ unclaimedRequest }, 201);
        }
        const registration = await requestSeat(account.id, context.req.valid('json'), new Date());
        return context.json({ registration }, 201);
      } catch (error) {
        const refusal = answerRegistrationError(error);
        return context.json(refusal.body, refusal.status);
      }
    },
  )
  .post(
    '/shotgun-requests/lookup',
    zValidator('json', unclaimedLookupInputSchema, answerInvalidInput),
    async (context) => {
      try {
        const unclaimedRequests = await lookUpUnclaimedRequests(
          context.req.valid('json'),
          new Date(),
        );
        return context.json({ unclaimedRequests });
      } catch (error) {
        const refusal = answerRegistrationError(error);
        return context.json(refusal.body, refusal.status);
      }
    },
  )
  .post(
    '/shotgun-requests/:id/claim',
    requireAccount,
    zValidator('param', requestIdParamSchema, answerInvalidInput),
    zValidator('json', claimInputSchema, answerInvalidInput),
    async (context) => {
      try {
        const registration = await claimShotgunRequest(
          context.get('accountId'),
          context.req.valid('param').id,
          context.req.valid('json').claimToken,
          new Date(),
        );
        return context.json({ registration });
      } catch (error) {
        const refusal = answerRegistrationError(error);
        return context.json(refusal.body, refusal.status);
      }
    },
  )
  .get(
    '/me/registration',
    requireAccount,
    zValidator('query', editionSlugInputSchema, answerInvalidInput),
    async (context) => {
      const registration = await findMyRegistration(
        context.get('accountId'),
        context.req.valid('query').editionSlug,
        new Date(),
      );
      return context.json({ registration });
    },
  )
  .post(
    '/me/registration/transfer-declared',
    requireAccount,
    zValidator('json', editionSlugInputSchema, answerInvalidInput),
    async (context) => {
      try {
        const registration = await declareTransferSent(
          context.get('accountId'),
          context.req.valid('json').editionSlug,
          new Date(),
        );
        return context.json({ registration });
      } catch (error) {
        const refusal = answerRegistrationError(error);
        return context.json(refusal.body, refusal.status);
      }
    },
  )
  .post(
    '/me/registration/withdraw',
    requireAccount,
    zValidator('json', editionSlugInputSchema, answerInvalidInput),
    async (context) => {
      try {
        const registration = await withdrawMyRegistration(
          context.get('accountId'),
          context.req.valid('json').editionSlug,
          new Date(),
        );
        return context.json({ registration });
      } catch (error) {
        const refusal = answerRegistrationError(error);
        return context.json(refusal.body, refusal.status);
      }
    },
  )
  .get(
    '/teams/:code',
    requireAccount,
    zValidator('param', teamCodeParamSchema, answerInvalidInput),
    async (context) => {
      try {
        const team = await getTeamByCode(context.req.valid('param').code, new Date());
        return context.json({ team });
      } catch (error) {
        const refusal = answerRegistrationError(error);
        return context.json(refusal.body, refusal.status);
      }
    },
  )
  .post(
    '/teams/:code/members',
    requireAccount,
    zValidator('param', teamCodeParamSchema, answerInvalidInput),
    async (context) => {
      try {
        const team = await joinTeam(
          context.get('accountId'),
          context.req.valid('param').code,
          new Date(),
        );
        return context.json({ team }, 201);
      } catch (error) {
        const refusal = answerRegistrationError(error);
        return context.json(refusal.body, refusal.status);
      }
    },
  )
  .post(
    '/me/waiver',
    requireAccount,
    zValidator('json', waiverInputSchema, answerInvalidInput),
    async (context) => {
      const input = context.req.valid('json');
      try {
        const waiver = await acceptWaiver(
          context.get('accountId'),
          input.editionSlug,
          input.textVersion,
          new Date(),
        );
        return context.json({ waiver });
      } catch (error) {
        const refusal = answerRegistrationError(error);
        return context.json(refusal.body, refusal.status);
      }
    },
  );

export { editionRegistrationRouter, registrationRouter };
