/**
 * @DependsOnExternal claude-routine
 */

import { describeThrownValue } from '@borso/shared/observability/thrown-value';
import { addWideEventFields, measureOutboundCall } from '@borso/shared/observability/wide-event';
import { readTalosSecret, type SecretReader } from '../secrets/secrets.setup';
import {
  buildFireBody,
  buildFireHeaders,
  type FireOutcome,
  readFireOutcome,
  type RoutineTrigger,
} from './routine-fire.core';

type ExternalFetcher = (url: string, init: RequestInit) => Promise<Response>;

export interface FireRoutineOptions {
  readonly fetcher?: ExternalFetcher;
  readonly readSecret?: SecretReader;
  readonly choice?: string | undefined;
}

const NETWORK_FAILURE_STATUS = 0;

// @FollowsBlueprint adapter-outcome-instead-of-a-throw
export async function fireRoutine(
  trigger: RoutineTrigger,
  subject: string,
  options: FireRoutineOptions = {},
): Promise<FireOutcome> {
  const readSecret = options.readSecret ?? readTalosSecret;
  const fetcher = options.fetcher ?? fetch;
  const fireUrl = await readSecret('fire-url');
  if (fireUrl === undefined) return { kind: 'skipped' };
  const [token, secretPhrase] = await Promise.all([
    readSecret('fire-token'),
    readSecret('secret-phrase'),
  ]);
  try {
    const response = await measureOutboundCall(
      'routine',
      async () =>
        await fetcher(fireUrl, {
          method: 'POST',
          headers: buildFireHeaders(token),
          body: buildFireBody(secretPhrase, trigger, subject, options.choice),
        }),
    );
    addWideEventFields({ 'routine.status_code': response.status });
    const answer: unknown = await response.json().catch(() => undefined);
    return readFireOutcome(response.status, answer);
  } catch (error) {
    addWideEventFields({ 'routine.fire_failure': describeThrownValue(error).type });
    return { kind: 'failed', status: NETWORK_FAILURE_STATUS };
  }
}
