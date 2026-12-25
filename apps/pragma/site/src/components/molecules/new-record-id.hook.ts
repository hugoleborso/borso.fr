import { useState } from 'react';

export interface NewRecordId {
  readonly id: string;
  readonly renew: () => void;
}

// @FollowsBlueprint hook-stateful-helper
export function useNewRecordId(): NewRecordId {
  const [id, setId] = useState<string>(() => crypto.randomUUID());
  return { id, renew: () => setId(crypto.randomUUID()) };
}
