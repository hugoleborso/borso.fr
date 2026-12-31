/** @Feature account */

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMutation } from '@borso/shared/query-cache/row-mutation';
import type { InferRequestType, InferResponseType } from 'hono/client';
import { api, refuseUnlessAccepted } from '../api.client';
import { membersKeys } from './members.queries';
import { forgetDevice } from './push.queries';
import { standingsKeys } from './standings.queries';
import { successesKeys } from './successes.queries';

const signUpRoute = api.api.accounts['sign-up'].$post;
const signInRoute = api.api.accounts['sign-in'].$post;
const signOutRoute = api.api.accounts['sign-out'].$post;
const goalRoute = api.api.me.goal.$put;
const portraitRoute = api.api.me.photo.$put;

type SignUpBody = InferRequestType<typeof signUpRoute>['json'];
type SignInBody = InferRequestType<typeof signInRoute>['json'];
type MeAnswer = InferResponseType<typeof api.api.me.$get>;
export type SignedInMember = NonNullable<MeAnswer['member']>;
export type Competition = MeAnswer['competition'];

export const accountKeys = {
  all: ['account'] as const,
  me: () => [...accountKeys.all, 'me'] as const,
};

// @FollowsBlueprint query-module
export function useMe() {
  return useQuery({
    queryKey: accountKeys.me(),
    queryFn: async () => {
      const response = await api.api.me.$get();
      await refuseUnlessAccepted(response);
      return await response.json();
    },
  });
}

function useWriteMember() {
  const queryClient = useQueryClient();
  return (member: SignedInMember | null) => {
    queryClient.setQueryData<MeAnswer>(accountKeys.me(), (known) =>
      known === undefined ? undefined : { ...known, member },
    );
  };
}

// @FollowsBlueprint query-pessimistic-mutation
export function useSignUp(onSignedUp: () => void) {
  const writeMember = useWriteMember();
  return useMutation({
    content: ['pseudo', 'password'],
    mutationFn: async (body: SignUpBody) => {
      const response = await signUpRoute({ json: body });
      await refuseUnlessAccepted(response);
      return (await response.json()).member;
    },
    onSuccess: (member) => {
      onSignedUp();
      writeMember(member);
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useSignIn() {
  const writeMember = useWriteMember();
  return useMutation({
    content: ['pseudo', 'password'],
    mutationFn: async (body: SignInBody) => {
      const response = await signInRoute({ json: body });
      await refuseUnlessAccepted(response);
      return (await response.json()).member;
    },
    onSuccess: writeMember,
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useChangeGoal() {
  const queryClient = useQueryClient();
  const writeMember = useWriteMember();
  return useMutation({
    content: ['goalPoints'],
    mutationFn: async ({ goalPoints }: { readonly goalPoints: number }) => {
      const response = await goalRoute({ json: { goalPoints } });
      await refuseUnlessAccepted(response);
      return (await response.json()).member;
    },
    onSuccess: (member) => {
      writeMember(member);
      void queryClient.invalidateQueries({ queryKey: standingsKeys.all });
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useChangePortrait() {
  const queryClient = useQueryClient();
  const writeMember = useWriteMember();
  return useMutation({
    content: ['objectKey'],
    mutationFn: async ({ objectKey }: { readonly objectKey: string }) => {
      const response = await portraitRoute({ json: { objectKey } });
      await refuseUnlessAccepted(response);
      return (await response.json()).member;
    },
    onSuccess: async (member) => {
      writeMember(member);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: standingsKeys.all }),
        queryClient.invalidateQueries({ queryKey: membersKeys.all }),
        queryClient.invalidateQueries({ queryKey: successesKeys.all }),
      ]);
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useSignOut(onSignedOut: () => void) {
  const queryClient = useQueryClient();
  const writeMember = useWriteMember();
  return useMutation({
    mutationFn: async () => {
      await forgetDevice();
      await refuseUnlessAccepted(await signOutRoute());
    },
    onSuccess: () => {
      onSignedOut();
      writeMember(null);
      queryClient.removeQueries({
        predicate: ({ queryKey }) => queryKey[0] !== accountKeys.all[0],
      });
    },
  });
}
