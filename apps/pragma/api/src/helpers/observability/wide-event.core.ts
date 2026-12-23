export type WideEventValue = string | number | boolean | readonly string[];
export type WideEventFields = Readonly<Record<string, WideEventValue>>;
type OptionalWideEventValue = WideEventValue | null | undefined;
export type OptionalWideEventFields = Readonly<Record<string, OptionalWideEventValue>>;

export type RequestOutcome = 'success' | 'refused' | 'failed';

export interface ServiceIdentity {
  readonly stage: string | undefined;
  readonly version: string | undefined;
}

export interface OpeningFacts {
  readonly service: ServiceIdentity;
  readonly isColdStart: boolean;
  readonly parentRequestId: string | undefined;
}

export interface HttpRequestEnding {
  readonly route: string;
  readonly status: number;
  readonly durationMilliseconds: number;
  readonly failure: unknown;
  readonly refusalBody: unknown;
}

export interface OutboundCall {
  readonly dependency: string;
  readonly durationMilliseconds: number;
  readonly hasFailed: boolean;
}

export interface ThrownValueDescription {
  readonly type: string;
  readonly code: string | undefined;
  readonly stack: string | undefined;
}

const SERVICE_NAME = 'pragma-api';
const FIRST_REFUSED_STATUS = 400;
const FIRST_FAILED_STATUS = 500;
const NON_ERROR_TYPE = 'NonErrorThrown';
const REQUEST_ID_FIELD = 'request.id';
const OUTCOME_FIELD = 'outcome';
const REFUSAL_REASON_FIELD = 'refusal.reason';
const UNEXPLAINED_REFUSAL = 'unexplained';

function isPresent(
  entry: readonly [string, OptionalWideEventValue],
): entry is [string, WideEventValue] {
  return entry[1] !== undefined && entry[1] !== null;
}

export function dropAbsentValues(fields: OptionalWideEventFields): WideEventFields {
  return Object.fromEntries(Object.entries(fields).filter(isPresent));
}

function isStringList(value: WideEventValue | undefined): value is readonly string[] {
  return Array.isArray(value);
}

function hasProperty<Key extends string>(
  value: unknown,
  key: Key,
): value is Readonly<Record<Key, unknown>> {
  return typeof value === 'object' && value !== null && key in value;
}

function selectText(value: unknown, key: string): string | undefined {
  if (!hasProperty(value, key)) return undefined;
  const text = value[key];
  return typeof text === 'string' ? text : undefined;
}

function selectStackFrames(failure: Error): string | undefined {
  const { message, stack } = failure;
  if (stack === undefined) return undefined;
  const framePattern =
    /^ {4}at (?:[\w$.<>[\] #]+ \()?(?:async )?(?:file:\/\/|node:|\/)\S+:\d+:\d+\)?$/u;
  const headerEnd = stack.includes(message) ? stack.indexOf(message) + message.length : 0;
  const frames = stack
    .slice(headerEnd)
    .split('\n')
    .filter((line) => framePattern.test(line));
  return frames.length === 0 ? undefined : frames.join('\n');
}

// @FollowsBlueprint core-decision
export function selectRequestOutcome(status: number): RequestOutcome {
  if (status >= FIRST_FAILED_STATUS) return 'failed';
  if (status >= FIRST_REFUSED_STATUS) return 'refused';
  return 'success';
}

export function describeThrownValue(thrown: unknown): ThrownValueDescription {
  if (thrown instanceof Error) {
    return {
      type: thrown.name,
      code: selectText(thrown, 'code') ?? selectText(thrown.cause, 'code'),
      stack: selectStackFrames(thrown),
    };
  }
  return { type: NON_ERROR_TYPE, code: undefined, stack: undefined };
}

export function listKnownTexts(text: string | undefined): readonly string[] {
  return text === undefined ? [] : [text];
}

export function buildFailureFields(thrown: unknown): WideEventFields {
  const description = describeThrownValue(thrown);
  return dropAbsentValues({
    [OUTCOME_FIELD]: 'failed',
    'error.type': description.type,
    'error.code': description.code,
    'error.stack': description.stack,
  });
}

export function buildServiceFields(service: ServiceIdentity): WideEventFields {
  return dropAbsentValues({
    'service.name': SERVICE_NAME,
    'service.stage': service.stage,
    'service.version': service.version,
  });
}

export function buildOpeningFields(
  facts: OpeningFacts,
  baseFields: OptionalWideEventFields,
): WideEventFields {
  return dropAbsentValues({
    ...buildServiceFields(facts.service),
    'lambda.cold_start': facts.isColdStart,
    'request.parent_id': facts.parentRequestId,
    ...baseFields,
  });
}

function isInputRefusal(refusal: unknown): boolean {
  if (selectText(refusal, 'name') === 'ZodError') return true;
  return hasProperty(refusal, 'issues') && Array.isArray(refusal.issues);
}

export function selectRefusalReason(failure: unknown, refusalBody: unknown): string | undefined {
  const refusal = hasProperty(refusalBody, 'error') ? refusalBody.error : undefined;
  if (isInputRefusal(refusal)) return 'invalid-input';
  const enumeratedWord = /^[a-z]+(?:[-_][a-z]+)*$/u;
  return [
    selectText(failure, 'code'),
    selectText(refusalBody, 'reason'),
    selectText(refusalBody, 'error'),
  ].find((reason) => reason !== undefined && enumeratedWord.test(reason));
}

function buildRefusalFields(ending: HttpRequestEnding): WideEventFields {
  return dropAbsentValues({
    [REFUSAL_REASON_FIELD]: selectRefusalReason(ending.failure, ending.refusalBody),
  });
}

export function buildHttpEndingFields(ending: HttpRequestEnding): WideEventFields {
  const outcome = selectRequestOutcome(ending.status);
  const failureFields =
    outcome === 'failed' && ending.failure !== undefined ? buildFailureFields(ending.failure) : {};
  return {
    'http.route': ending.route,
    'http.response.status_code': ending.status,
    duration_ms: ending.durationMilliseconds,
    ...failureFields,
    ...(outcome === 'refused' ? buildRefusalFields(ending) : {}),
    [OUTCOME_FIELD]: outcome,
  };
}

export function buildReturnedFields(fields: WideEventFields): WideEventFields {
  const outcome = fields[OUTCOME_FIELD];
  if (outcome === undefined) return { [OUTCOME_FIELD]: 'success' };
  const isUnexplained = outcome === 'refused' && fields[REFUSAL_REASON_FIELD] === undefined;
  return isUnexplained ? { [REFUSAL_REASON_FIELD]: UNEXPLAINED_REFUSAL } : {};
}

export function mergeWideEventFields(
  current: WideEventFields,
  added: WideEventFields,
): WideEventFields {
  const merged: Record<string, WideEventValue> = { ...current };
  for (const [key, value] of Object.entries(added)) {
    const held = current[key];
    merged[key] = isStringList(held) && isStringList(value) ? [...held, ...value] : value;
  }
  return merged;
}

export function selectRequestId(fields: WideEventFields): string | undefined {
  const requestId = fields[REQUEST_ID_FIELD];
  return typeof requestId === 'string' ? requestId : undefined;
}

export function addToWideEventCount(
  current: WideEventFields,
  key: string,
  amount: number,
): WideEventFields {
  const held = current[key];
  return { ...current, [key]: (typeof held === 'number' ? held : 0) + amount };
}

export function addOutboundCall(current: WideEventFields, call: OutboundCall): WideEventFields {
  const { dependency } = call;
  const counted = addToWideEventCount(current, `${dependency}.calls`, 1);
  const timed = addToWideEventCount(
    counted,
    `${dependency}.duration_ms`,
    call.durationMilliseconds,
  );
  return addToWideEventCount(timed, `${dependency}.failures`, call.hasFailed ? 1 : 0);
}

export function serializeWideEvent(fields: WideEventFields): string {
  return `${JSON.stringify(fields)}\n`;
}

export function selectLambdaRequestId(environment: unknown): string | undefined {
  if (!hasProperty(environment, 'lambdaContext')) return undefined;
  const { lambdaContext } = environment;
  if (!hasProperty(lambdaContext, 'awsRequestId')) return undefined;
  const { awsRequestId } = lambdaContext;
  return typeof awsRequestId === 'string' ? awsRequestId : undefined;
}
