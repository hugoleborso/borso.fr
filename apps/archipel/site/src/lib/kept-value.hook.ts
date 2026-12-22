import { replaceEqualDeep } from '@tanstack/react-query';
import { useState } from 'react';

// @FollowsBlueprint hook-stateful-helper
export function useKeptValue<TValue>(value: TValue): TValue {
  const [kept, setKept] = useState(value);
  const next = replaceEqualDeep(kept, value);
  const isChanged = next !== kept;
  if (isChanged) setKept(next);
  return next;
}
