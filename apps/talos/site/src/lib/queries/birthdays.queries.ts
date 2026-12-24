import { useQuery } from '@tanstack/react-query';
import { ApiError, api } from '../api.client';
import { nameBirthdays } from './named-texts.core';

export const birthdayKeys = {
  all: ['birthdays'] as const,
  digest: () => [...birthdayKeys.all, 'digest'] as const,
};

// @FollowsBlueprint query-module
export function useBirthdays() {
  return useQuery({
    queryKey: birthdayKeys.digest(),
    select: nameBirthdays,
    queryFn: async () => {
      const response = await api.api.birthdays.$get();
      if (!response.ok) throw new ApiError(response.status, `birthdays ${response.status}`, null);
      return await response.json();
    },
  });
}
