import { useQueryClient } from '@tanstack/react-query';
import { type Identified, selectRefusedCreationId } from './repeated-creation.core';

// @FollowsBlueprint query-module
export function useIdentifyCreation(): <Fields extends object>(
  fields: Fields,
) => Identified<Fields> {
  const mutations = useQueryClient().getMutationCache();
  return (fields) => {
    const sent = mutations.getAll().map(({ state }) => state);
    return { ...fields, id: selectRefusedCreationId(sent, fields) ?? crypto.randomUUID() };
  };
}
