import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, api, testSeedApi } from '../api';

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
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: authKeys.all });
    },
  });
}

export interface PasswordSignInVariables {
  readonly email: string;
  readonly password: string;
  readonly newPassword?: string;
}

export interface PasswordSignUpVariables {
  readonly email: string;
  readonly password: string;
  readonly displayName: string;
}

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
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: authKeys.all });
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
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: authKeys.all });
    },
  });
}

export interface PasswordResetVariables {
  readonly email: string;
  readonly temporaryPassword: string;
}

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
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: authKeys.all });
    },
  });
}
