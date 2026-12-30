import { buildFailureFields } from './thrown-value.core';
import { AsyncLocalStorage } from 'node:async_hooks';
import {
  addOutboundCall,
  addToWideEventCount,
  buildOpeningFields,
  buildReturnedFields,
  dropAbsentValues,
  mergeWideEventFields,
  type OptionalWideEventFields,
  type OutboundCall,
  selectRequestId,
  serializeWideEvent,
  type WideEventFields,
} from './wide-event.core';
import { readDeployedVersion } from './wide-event.environment';

export { selectRequestOutcome } from './wide-event.core';
export type { WideEventFields, WideEventValue } from './wide-event.core';

interface WideEventScope {
  fields: WideEventFields;
}

const openScopes = new AsyncLocalStorage<WideEventScope>();

export interface WideEventReporting {
  readonly serviceName: string;
  readonly recordOnSpan: (fields: WideEventFields) => void;
}

export type RunInWideEvent = <Answer>(
  baseFields: OptionalWideEventFields,
  work: () => Promise<Answer>,
) => Promise<Answer>;

// @FollowsBlueprint adapter-external-service
export function buildWideEventRun(reporting: WideEventReporting): RunInWideEvent {
  let isColdStart = true;
  return async (baseFields, work) => {
    const parentRequestId = selectRequestId(openScopes.getStore()?.fields ?? {});
    const isFirstEventOfInstance = isColdStart;
    isColdStart = false;
    const scope: WideEventScope = {
      fields: buildOpeningFields(
        {
          service: { name: reporting.serviceName, ...readDeployedVersion() },
          isColdStart: isFirstEventOfInstance,
          parentRequestId,
        },
        baseFields,
      ),
    };
    let endingFields: WideEventFields = {};
    try {
      const answer = await openScopes.run(scope, work);
      endingFields = buildReturnedFields(scope.fields);
      return answer;
    } catch (error) {
      endingFields = buildFailureFields(error);
      throw error;
    } finally {
      scope.fields = mergeWideEventFields(scope.fields, endingFields);
      process.stdout.write(serializeWideEvent(scope.fields));
      reporting.recordOnSpan(scope.fields);
    }
  };
}

export function addWideEventFields(fields: OptionalWideEventFields): void {
  const scope = openScopes.getStore();
  if (scope === undefined) return;
  scope.fields = mergeWideEventFields(scope.fields, dropAbsentValues(fields));
}

export function countInWideEvent(key: string, amount: number): void {
  const scope = openScopes.getStore();
  if (scope === undefined) return;
  scope.fields = addToWideEventCount(scope.fields, key, amount);
}

function recordOutboundCall(call: OutboundCall): void {
  const scope = openScopes.getStore();
  if (scope === undefined) return;
  scope.fields = addOutboundCall(scope.fields, call);
}

export async function measureOutboundCall<Answer>(
  dependency: string,
  call: () => Promise<Answer>,
  isFailedAnswer?: (answer: Answer) => boolean,
): Promise<Answer> {
  const startedAt = performance.now();
  let hasFailed = true;
  try {
    const answer = await call();
    hasFailed = isFailedAnswer?.(answer) === true;
    return answer;
  } finally {
    recordOutboundCall({
      dependency,
      durationMilliseconds: Math.round(performance.now() - startedAt),
      hasFailed,
    });
  }
}
