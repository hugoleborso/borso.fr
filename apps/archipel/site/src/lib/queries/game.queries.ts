/** @Feature game */

import type { Action, Refusal } from '@domain/action.types';
import type { PlayerColour } from '@domain/game-settings.types';
import type { Reaction } from '@domain/views/live-message.types';
import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMutation } from '@borso/shared/query-cache/row-mutation';
import {
  api,
  type CreateGameBody,
  type GameAnswer,
  type LobbyChange,
  type PlayAnswer,
  refuseUnlessAccepted,
  refuseUnlessAnswered,
  type SeatedAnswer,
} from '../api.client';
import { forgetSeat, saveProfile, saveSeatToken } from '../device-profile.store';
import { type GameCache, receiveAnswer, selectViewerColour } from '../game-cache.core';

const gameRoute = api.api.games[':code'];

export interface ClientConfig {
  readonly websocketUrl: string | null;
}

const NO_CONFIG: ClientConfig = { websocketUrl: null };

export const gameKeys = {
  all: ['game'] as const,
  detail: (code: string) => [...gameKeys.all, code] as const,
  config: ['config'] as const,
};

function authorise(token: string | null): { headers: Record<string, string> } {
  return { headers: token === null ? {} : { authorization: `Bearer ${token}` } };
}

function readRefusal(answer: PlayAnswer): Refusal | null {
  return 'refused' in answer ? answer.refused : null;
}

export function storeAnswer(queryClient: QueryClient, answer: GameAnswer): GameCache {
  const cache = receiveAnswer(
    queryClient.getQueryData<GameCache>(gameKeys.detail(answer.code)),
    answer,
  );
  queryClient.setQueryData(gameKeys.detail(answer.code), cache);
  return cache;
}

async function fetchClientConfig(): Promise<ClientConfig> {
  const response = await api.api.config.$get().catch(() => null);
  if (response?.ok !== true) return NO_CONFIG;
  return await response.json();
}

// @FollowsBlueprint query-module
export function useConfig() {
  return useQuery({
    queryKey: gameKeys.config,
    queryFn: fetchClientConfig,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

async function openOwnSeat(queryClient: QueryClient, code: string): Promise<GameCache> {
  const response = await gameRoute.seats.me.$post({ param: { code } });
  await refuseUnlessAccepted(response);
  const seated = await response.json();
  if (seated.seatToken !== null) saveSeatToken(seated.code, seated.seatToken);
  return storeAnswer(queryClient, seated);
}

export async function fetchGame(
  queryClient: QueryClient,
  code: string,
  token: string | null,
): Promise<GameCache> {
  if (token === null) return await openOwnSeat(queryClient, code);
  const response = await gameRoute.$get({ param: { code } }, authorise(token));
  await refuseUnlessAccepted(response);
  return storeAnswer(queryClient, await response.json());
}

export function useGame(code: string, token: string | null) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: gameKeys.detail(code),
    queryFn: async () => await fetchGame(queryClient, code, token),
    enabled: code.length > 0,
    retry: false,
  });
}

function keepSeat(queryClient: QueryClient, seated: SeatedAnswer, nickname: string): GameCache {
  if (seated.seatToken !== null) saveSeatToken(seated.code, seated.seatToken);
  saveProfile({ nickname });
  return storeAnswer(queryClient, seated);
}

async function changeLobby(
  code: string,
  token: string | null,
  change: LobbyChange,
): Promise<GameAnswer> {
  const response = await gameRoute.lobby.$patch(
    { param: { code }, json: change },
    authorise(token),
  );
  await refuseUnlessAccepted(response);
  return await response.json();
}

// @FollowsBlueprint query-claiming-a-seat-nobody-else-may-take
export function useCreateGame() {
  const queryClient = useQueryClient();
  return useMutation({
    content: ['nickname'],
    mutationFn: async (game: CreateGameBody) => {
      const response = await api.api.games.$post({ json: game });
      await refuseUnlessAccepted(response);
      return keepSeat(queryClient, await response.json(), game.nickname);
    },
  });
}

export interface JoinRequest {
  readonly nickname: string;
  readonly colour: PlayerColour | null;
}

export function useJoinGame(code: string) {
  const queryClient = useQueryClient();
  return useMutation({
    content: ['nickname'],
    mutationFn: async ({ nickname, colour }: JoinRequest) => {
      const response = await gameRoute.seats.$post({ param: { code }, json: { nickname } });
      await refuseUnlessAccepted(response);
      const seated = await response.json();
      const cache = keepSeat(queryClient, seated, nickname);
      const isColourKept = colour === null || colour === selectViewerColour(cache);
      if (seated.seatToken === null || isColourKept) return cache;
      return storeAnswer(queryClient, await changeLobby(code, seated.seatToken, { colour }));
    },
  });
}

// @FollowsBlueprint query-settled-from-the-write-response
export function useChangeLobby(code: string, token: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (change: LobbyChange) =>
      storeAnswer(queryClient, await changeLobby(code, token, change)),
  });
}

export function useLeaveLobby(code: string, token: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const response = await gameRoute.seats.me.$delete({ param: { code } }, authorise(token));
      await refuseUnlessAccepted(response);
      forgetSeat(code);
      queryClient.removeQueries({ queryKey: gameKeys.detail(code) });
    },
  });
}

export function useStartGame(code: string, token: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const response = await gameRoute.start.$post({ param: { code } }, authorise(token));
      await refuseUnlessAnswered(response);
      return storeAnswer(queryClient, await response.json());
    },
  });
}

export interface PlayOutcome {
  readonly refusal: Refusal | null;
  readonly action: Action;
  readonly revision: number;
}

export function usePlayAction(code: string, token: string | null, onError: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    content: ['revisionSeen'],
    mutationFn: async (variables: {
      action: Action;
      revisionSeen: number;
    }): Promise<PlayOutcome> => {
      const response = await gameRoute.actions.$post(
        { param: { code }, json: variables },
        authorise(token),
      );
      await refuseUnlessAnswered(response);
      const answer = await response.json();
      storeAnswer(queryClient, answer);
      return {
        refusal: readRefusal(answer),
        action: variables.action,
        revision: answer.view.revision,
      };
    },
    onError,
  });
}

export async function requestAdvance(
  queryClient: QueryClient,
  code: string,
  token: string | null,
  revisionSeen: number,
): Promise<void> {
  const response = await gameRoute.advance
    .$post({ param: { code }, json: { revisionSeen } }, authorise(token))
    .catch(() => null);
  if (response?.ok !== true) return;
  storeAnswer(queryClient, await response.json());
}

export function useSendReaction(code: string, token: string | null, onError: () => void) {
  return useMutation({
    mutationFn: async (reaction: Reaction) => {
      const response = await gameRoute.reactions.$post(
        { param: { code }, json: { reaction, target: null } },
        authorise(token),
      );
      await refuseUnlessAccepted(response);
    },
    onError,
  });
}

export function useResumeSeat(code: string, token: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const response = await gameRoute.resume.$post({ param: { code } }, authorise(token));
      await refuseUnlessAnswered(response);
      return storeAnswer(queryClient, await response.json());
    },
  });
}

export function useStartRematch(code: string, token: string | null) {
  return useMutation({
    mutationFn: async () => {
      const response = await gameRoute.rematch.$post({ param: { code } }, authorise(token));
      await refuseUnlessAccepted(response);
      const { code: rematchCode } = await response.json();
      return rematchCode;
    },
  });
}
