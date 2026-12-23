/** @Feature auth */

import {
  type MutationMeta,
  type QueryClient,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { isBandDataQuery } from '../../components/organisms/session-gate.core';
import { ApiError, api, outbox } from '../api.client';
import { startPasskeyLogin } from '../passkey.adapter';
import {
  forgetSessionMarker,
  forgetSessionMember,
  readSessionMember,
  rememberSessionMarker,
  rememberSessionMember,
} from '../session-marker.adapter';
import { writeKeepingStaleness } from './cache-write.queries';

export const authKeys = {
  all: ['auth'] as const,
  session: () => [...authKeys.all, 'session'] as const,
};

export interface SessionProbeResult {
  readonly authenticated: boolean;
}

const UNAUTHORISED_STATUS = 401;

export function isSignedIn(queryClient: QueryClient): boolean {
  return queryClient.getQueryData<SessionProbeResult>(authKeys.session())?.authenticated === true;
}

async function probeSession(): Promise<SessionProbeResult> {
  const response = await api.api.instruments.$get();
  if (response.status !== UNAUTHORISED_STATUS) return { authenticated: true };
  forgetSessionMarker();
  return { authenticated: false };
}

export function sessionProbeQueryOptions() {
  return queryOptions({
    queryKey: authKeys.session(),
    queryFn: probeSession,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });
}

export function useSessionProbe(isEnabled: boolean) {
  return useQuery({ ...sessionProbeQueryOptions(), enabled: isEnabled });
}

async function throwOnFailure(response: Response, label: string) {
  if (response.ok) return;
  const failureBody: unknown = await response.json().catch(() => null);
  throw new ApiError(response.status, `${label} ${String(response.status)}`, failureBody);
}

interface SignIn<SignedIn> {
  readonly signedIn: SignedIn;
  readonly previousMemberId: string | null;
}

async function signInAlone<SignedIn>(request: () => Promise<SignedIn>): Promise<SignIn<SignedIn>> {
  const previousMemberId = readSessionMember();
  forgetSessionMember();
  try {
    return { signedIn: await request(), previousMemberId };
  } catch (error) {
    if (previousMemberId !== null) rememberSessionMember(previousMemberId);
    outbox.resume();
    throw error;
  }
}

function openSession(
  queryClient: QueryClient,
  { signedIn, previousMemberId }: SignIn<{ readonly memberId: string }>,
): void {
  const isAnotherMember = previousMemberId !== null && previousMemberId !== signedIn.memberId;
  if (isAnotherMember) {
    queryClient.removeQueries({ predicate: (query) => isBandDataQuery(query.queryKey) });
  }
  rememberSessionMarker();
  rememberSessionMember(signedIn.memberId);
  writeKeepingStaleness<SessionProbeResult>(queryClient, authKeys.session(), {
    authenticated: true,
  });
  outbox.resume();
}

function readSignedInMember(body: object): { readonly memberId: string } {
  if ('memberId' in body && typeof body.memberId === 'string') return { memberId: body.memberId };
  throw new ApiError(0, 'sign-in-response', body);
}

async function postLogin(username: string, password: string) {
  const response = await api.api.auth.login.$post({ json: { username, password } });
  await throwOnFailure(response, 'login');
  return readSignedInMember(await response.json());
}

// @FollowsBlueprint query-pessimistic-mutation
export function useLogin(meta?: MutationMeta) {
  const queryClient = useQueryClient();
  return useMutation({
    meta,
    mutationFn: (variables: { username: string; password: string }) =>
      signInAlone(() => postLogin(variables.username, variables.password)),
    onSuccess: (signIn) => openSession(queryClient, signIn),
  });
}

export interface RecoverPasswordVariables {
  readonly username: string;
  readonly sharedPassword: string;
  readonly newPassword: string;
}

async function postRecoverPassword(variables: RecoverPasswordVariables) {
  const response = await api.api.auth['recover-password'].$post({ json: variables });
  await throwOnFailure(response, 'recover-password');
  return readSignedInMember(await response.json());
}

// @FollowsBlueprint query-pessimistic-mutation
export function useRecoverPassword(meta?: MutationMeta) {
  const queryClient = useQueryClient();
  return useMutation({
    meta,
    mutationFn: (variables: RecoverPasswordVariables) =>
      signInAlone(() => postRecoverPassword(variables)),
    onSuccess: (signIn) => openSession(queryClient, signIn),
  });
}

async function loginWithPasskey() {
  const optionsResponse = await api.api.auth.passkey.authentication.options.$post();
  await throwOnFailure(optionsResponse, 'passkey-options');
  const assertion = await startPasskeyLogin(await optionsResponse.json());
  const response = await api.api.auth.passkey.authentication.verify.$post({
    json: { response: assertion },
  });
  await throwOnFailure(response, 'passkey-verify');
  return readSignedInMember(await response.json());
}

export function usePasskeyLogin(meta?: MutationMeta) {
  const queryClient = useQueryClient();
  return useMutation({
    meta,
    mutationFn: () => signInAlone(loginWithPasskey),
    onSuccess: (signIn) => openSession(queryClient, signIn),
  });
}
