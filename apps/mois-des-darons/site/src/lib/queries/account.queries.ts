/** @Feature account */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InferRequestType, InferResponseType } from 'hono/client';
import { api, refuseUnlessAccepted } from '../api.client';
import { standingsKeys } from './standings.queries';

const signUpRoute = api.api.accounts['sign-up'].$post;
const signInRoute = api.api.accounts['sign-in'].$post;
const goalRoute = api.api.me.goal.$put;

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
  return (member: SignedInMember) => {
    queryClient.setQueryData<MeAnswer>(accountKeys.me(), (known) =>
      known === undefined ? undefined : { ...known, member },
    );
  };
}

// @FollowsBlueprint query-pessimistic-mutation
export function useSignUp(onSignedUp: () => void) {
  const writeMember = useWriteMember();
  return useMutation({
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
    mutationFn: async (body: SignInBody) => {
      const response = await signInRoute({ json: body });
      await refuseUnlessAccepted(response);
      return (await response.json()).member;
    },
    onSuccess: writeMember,
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useChangeGoal(onSaved: () => void) {
  const queryClient = useQueryClient();
  const writeMember = useWriteMember();
  return useMutation({
    mutationFn: async (goalPoints: number) => {
      const response = await goalRoute({ json: { goalPoints } });
      await refuseUnlessAccepted(response);
      return (await response.json()).member;
    },
    onSuccess: async (member) => {
      onSaved();
      writeMember(member);
      await queryClient.invalidateQueries({ queryKey: standingsKeys.all });
    },
  });
}
