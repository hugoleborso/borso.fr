/** @Feature account */

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMutation } from '@borso/shared/query-cache/row-mutation';
import { type InferRequestType, type InferResponseType } from 'hono/client';
import { api, refuseUnlessAccepted } from '../api.client';
import { saveProfile } from '../device-profile.store';
import { createPasskeyOnDevice, presentPasskeyOnDevice } from './passkey.adapter';

const signUpRoute = api.api.accounts['sign-up'].$post;
const passwordSignInRoute = api.api.accounts['sign-in'].password.$post;
const passwordResetRoute = api.api.accounts['password-reset'].$post;
const meRoute = api.api.me;

type SignUpInput = InferRequestType<typeof signUpRoute>['json'];
type PasswordSignInInput = InferRequestType<typeof passwordSignInRoute>['json'];
type PasswordResetInput = InferRequestType<typeof passwordResetRoute>['json'];
type ProfileChangeInput = InferRequestType<typeof meRoute.$patch>['json'];
export type PlayerView = NonNullable<InferResponseType<typeof meRoute.$get>['player']>;

export const accountKeys = {
  all: ['account'] as const,
  me: () => [...accountKeys.all, 'me'] as const,
  config: () => [...accountKeys.all, 'config'] as const,
};

function keepNickname(player: PlayerView | null): void {
  if (player === null || player.nickname === '') return;
  saveProfile({ nickname: player.nickname });
}

// @FollowsBlueprint query-module
export function useMe() {
  return useQuery({
    queryKey: accountKeys.me(),
    queryFn: async () => {
      const response = await api.api.me.$get();
      await refuseUnlessAccepted(response);
      const { player } = await response.json();
      keepNickname(player);
      return player;
    },
  });
}

export function useAccountConfig() {
  return useQuery({
    queryKey: accountKeys.config(),
    queryFn: async () => {
      const response = await api.api.accounts.config.$get();
      await refuseUnlessAccepted(response);
      return await response.json();
    },
    staleTime: Number.POSITIVE_INFINITY,
  });
}

function useWritePlayer() {
  const queryClient = useQueryClient();
  return async (player: PlayerView | null) => {
    await queryClient.cancelQueries({ queryKey: accountKeys.me() });
    keepNickname(player);
    queryClient.setQueryData(accountKeys.me(), player);
  };
}

// @FollowsBlueprint query-pessimistic-mutation
export function useSignUp() {
  const writePlayer = useWritePlayer();
  return useMutation({
    content: ['email', 'password', 'nickname'],
    mutationFn: async (input: SignUpInput) => {
      const response = await signUpRoute({ json: input });
      await refuseUnlessAccepted(response);
      return (await response.json()).player;
    },
    onSuccess: writePlayer,
  });
}

export function usePasswordSignIn() {
  const writePlayer = useWritePlayer();
  return useMutation({
    content: ['email', 'password'],
    mutationFn: async (input: PasswordSignInInput) => {
      const response = await passwordSignInRoute({ json: input });
      await refuseUnlessAccepted(response);
      return (await response.json()).player;
    },
    onSuccess: writePlayer,
  });
}

export function useGoogleSignIn() {
  const writePlayer = useWritePlayer();
  return useMutation({
    content: ['idToken'],
    mutationFn: async ({ idToken }: { readonly idToken: string }) => {
      const response = await api.api.accounts['sign-in'].google.$post({ json: { idToken } });
      await refuseUnlessAccepted(response);
      return (await response.json()).player;
    },
    onSuccess: writePlayer,
  });
}

export function usePasskeySignIn() {
  const writePlayer = useWritePlayer();
  return useMutation({
    mutationFn: async () => {
      const optionsResponse = await api.api.accounts['sign-in'].passkey.options.$post();
      await refuseUnlessAccepted(optionsResponse);
      const { options } = await optionsResponse.json();
      const assertion = await presentPasskeyOnDevice(options);
      const response = await api.api.accounts['sign-in'].passkey.$post({
        json: { response: assertion },
      });
      await refuseUnlessAccepted(response);
      return (await response.json()).player;
    },
    onSuccess: writePlayer,
  });
}

export function useAddPasskey() {
  const writePlayer = useWritePlayer();
  return useMutation({
    mutationFn: async () => {
      const optionsResponse = await api.api.accounts.passkeys.options.$post();
      await refuseUnlessAccepted(optionsResponse);
      const { options } = await optionsResponse.json();
      const attestation = await createPasskeyOnDevice(options);
      const response = await api.api.accounts.passkeys.$post({ json: { response: attestation } });
      await refuseUnlessAccepted(response);
      return (await response.json()).player;
    },
    onSuccess: writePlayer,
  });
}

export function usePasswordResetRequest() {
  return useMutation({
    content: ['email'],
    mutationFn: async ({ email }: { readonly email: string }) => {
      const response = await api.api.accounts['password-reset'].request.$post({
        json: { email },
      });
      await refuseUnlessAccepted(response);
    },
  });
}

export function usePasswordReset() {
  return useMutation({
    content: ['token', 'password'],
    mutationFn: async (input: PasswordResetInput) => {
      const response = await passwordResetRoute({ json: input });
      await refuseUnlessAccepted(response);
      return (await response.json()).isReset;
    },
  });
}

export function useProfileChange() {
  const writePlayer = useWritePlayer();
  return useMutation({
    mutationFn: async (change: ProfileChangeInput) => {
      const response = await api.api.me.$patch({ json: change });
      await refuseUnlessAccepted(response);
      return (await response.json()).player;
    },
    onSuccess: writePlayer,
  });
}

export function useSignOut() {
  const writePlayer = useWritePlayer();
  return useMutation({
    mutationFn: async () => {
      const response = await api.api.accounts['sign-out'].$post();
      await refuseUnlessAccepted(response);
      return (await response.json()).player;
    },
    onSuccess: writePlayer,
  });
}
