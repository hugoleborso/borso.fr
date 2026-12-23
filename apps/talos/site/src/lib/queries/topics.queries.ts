import { useQuery } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { ApiError, api } from '../api.client';
import { nameTopics } from './named-texts.core';

export const topicsKeys = {
  all: ['topics'] as const,
  state: () => [...topicsKeys.all, 'state'] as const,
};

type TopicsResponse = InferResponseType<typeof api.api.topics.$get, 200>;
export type ListedTopic = TopicsResponse['topics'][number];

// @FollowsBlueprint query-module
export function useTopics() {
  return useQuery({
    queryKey: topicsKeys.state(),
    select: nameTopics,
    queryFn: async () => {
      const response = await api.api.topics.$get();
      if (!response.ok) {
        throw new ApiError(response.status, `topics ${response.status}`, null);
      }
      return await response.json();
    },
  });
}
