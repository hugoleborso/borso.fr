import { hashKey } from '@tanstack/react-query';

export type Identified<Body> = Body & { readonly id: string };

export interface SentCreation {
  readonly status: 'idle' | 'pending' | 'error' | 'success';
  readonly variables: unknown;
}

function readOwnId(variables: unknown): string | null {
  const id: unknown = Reflect.get(Object(variables), 'id');
  return typeof id === 'string' ? id : null;
}

// @FollowsBlueprint core-decision
export function selectRefusedCreationId(
  sent: readonly SentCreation[],
  fields: object,
): string | null {
  const last = [...sent]
    .reverse()
    .find(
      ({ variables }) =>
        hashKey([variables]) === hashKey([{ ...fields, id: readOwnId(variables) }]),
    );
  return last?.status === 'error' ? readOwnId(last.variables) : null;
}
