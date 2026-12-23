import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InferRequestType, InferResponseType } from 'hono/client';
import { ApiError, api, testSeedApi } from '../api';
import { registrationKeys } from './registration.queries';

// @FollowsBlueprint query-module
export const authKeys = {
  all: ['auth'] as const,
  configuration: () => [...authKeys.all, 'configuration'] as const,
  signedInAccount: () => [...authKeys.all, 'me'] as const,
};

export interface TestSignInVariables {
  readonly subject: string;
  readonly email: string;
  readonly displayName: string;
}

type CachedSignedInAccount = InferResponseType<typeof api.api.auth.me.$get>;

async function writeTheSignedInAccount(
  queryClient: QueryClient,
  account: CachedSignedInAccount['account'],
): Promise<void> {
  await queryClient.cancelQueries({ queryKey: authKeys.signedInAccount() });
  queryClient.setQueryData<CachedSignedInAccount>(authKeys.signedInAccount(), { account });
}

export async function forgetTheSignedInAccount(queryClient: QueryClient): Promise<void> {
  await writeTheSignedInAccount(queryClient, null);
  queryClient.removeQueries({ queryKey: registrationKeys.everyMine() });
  queryClient.removeQueries({ queryKey: registrationKeys.profile() });
}

export function useSignInConfiguration() {
  return useQuery({
    queryKey: authKeys.configuration(),
    queryFn: async () => {
      const response = await api.api.auth.config.$get();
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
      return response.json();
    },
  });
}

export function useSignedInAccount() {
  return useQuery({
    queryKey: authKeys.signedInAccount(),
    queryFn: async () => {
      const response = await api.api.auth.me.$get();
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
      return response.json();
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useGoogleSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: { readonly credential: string }) => {
      const response = await api.api.auth.google.$post({
        json: { credential: variables.credential },
      });
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
      return response.json();
    },
    onSuccess: async (answer) => {
      await writeTheSignedInAccount(queryClient, answer.account);
    },
  });
}

type PasswordSignInVariables = InferRequestType<
  (typeof api.api.auth.password)['sign-in']['$post']
>['json'];

type PasswordSignUpVariables = InferRequestType<
  (typeof api.api.auth.password)['sign-up']['$post']
>['json'];

// @FollowsBlueprint query-pessimistic-mutation
export function usePasswordSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: PasswordSignInVariables) => {
      const response = await api.api.auth.password['sign-in'].$post({ json: variables });
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
      return response.json();
    },
    onSuccess: async (answer) => {
      await writeTheSignedInAccount(queryClient, answer.account);
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function usePasswordSignUp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: PasswordSignUpVariables) => {
      const response = await api.api.auth.password['sign-up'].$post({ json: variables });
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
      return response.json();
    },
    onSuccess: async (answer) => {
      await writeTheSignedInAccount(queryClient, answer.account);
    },
  });
}

type PasswordResetLinkVariables = InferRequestType<
  (typeof api.api.auth.password)['reset-request']['$post']
>['json'];

// @FollowsBlueprint query-pessimistic-mutation
export function usePasswordResetLinkRequest() {
  return useMutation({
    mutationFn: async (variables: PasswordResetLinkVariables) => {
      const response = await api.api.auth.password['reset-request'].$post({ json: variables });
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
    },
  });
}

type NewPasswordVariables = InferRequestType<
  (typeof api.api.auth.password)['reset']['$post']
>['json'];

// @FollowsBlueprint query-pessimistic-mutation
export function useNewPassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: NewPasswordVariables) => {
      const response = await api.api.auth.password.reset.$post({ json: variables });
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
    },
    onSuccess: async () => {
      await forgetTheSignedInAccount(queryClient);
    },
  });
}

type PasswordResetVariables = InferRequestType<
  (typeof api.api.admin)['password-accounts']['reset']['$post']
>['json'];

// @FollowsBlueprint query-pessimistic-mutation
export function usePasswordReset() {
  return useMutation({
    mutationFn: async (variables: PasswordResetVariables) => {
      const response = await api.api.admin['password-accounts'].reset.$post({ json: variables });
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useTestSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: TestSignInVariables) => {
      const response = await testSeedApi['sign-in'].$post({ json: variables });
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: authKeys.all });
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const response = await api.api.auth.logout.$post();
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
    },
    onSuccess: async () => {
      await forgetTheSignedInAccount(queryClient);
    },
  });
}
