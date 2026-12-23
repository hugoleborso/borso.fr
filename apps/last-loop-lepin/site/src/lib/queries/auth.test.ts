import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { registrationKeys } from './registration.queries';

vi.mock('../api', () => ({ ApiError: Error, api: {}, testSeedApi: {} }));

const { authKeys, writeTheSignedInAccount } = await import('./auth');

const MAX = { id: 'account-max', email: 'max@example.fr', displayName: 'Max', isOrganiser: false };

describe('writeTheSignedInAccount', () => {
  it.each([
    ['a sign-out', null],
    ['the sign-in of another account', MAX],
  ])(
    'drops the registrations and the profile of the previous account at %s, and keeps the signed-out clicks',
    async (_moment, account) => {
      const queryClient = new QueryClient();
      queryClient.setQueryData(authKeys.signedInAccount(), { account: { id: 'account-lou' } });
      queryClient.setQueryData(registrationKeys.mine('2026'), { registration: 'of Lou' });
      queryClient.setQueryData(registrationKeys.mine('2027'), { registration: 'of Lou' });
      queryClient.setQueryData(registrationKeys.profile(), { profile: 'of Lou' });
      queryClient.setQueryData(registrationKeys.unclaimed('2026'), ['a signed-out click']);

      await writeTheSignedInAccount(queryClient, account);

      expect(queryClient.getQueryData(authKeys.signedInAccount())).toEqual({ account });
      expect(queryClient.getQueryData(registrationKeys.mine('2026'))).toBeUndefined();
      expect(queryClient.getQueryData(registrationKeys.mine('2027'))).toBeUndefined();
      expect(queryClient.getQueryData(registrationKeys.profile())).toBeUndefined();
      expect(queryClient.getQueryData(registrationKeys.unclaimed('2026'))).toEqual([
        'a signed-out click',
      ]);
    },
  );
});
