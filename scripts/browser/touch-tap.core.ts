import { z } from 'zod';

const recordedInputEventSchema = z
  .object({ type: z.string(), pointerType: z.string(), isOnTarget: z.boolean() })
  .readonly();

export type RecordedInputEvent = z.infer<typeof recordedInputEventSchema>;

export const TOUCH_TAP_BINDING = '__touchTapReport';

const bindingCallSchema = z.object({
  method: z.literal('Runtime.bindingCalled'),
  params: z.object({ name: z.string(), payload: z.string() }),
});

export function readReportedEvent(
  message: string,
  bindingName: string = TOUCH_TAP_BINDING,
): RecordedInputEvent | null {
  const parsedMessage: unknown = JSON.parse(message);
  const call = bindingCallSchema.safeParse(parsedMessage);
  if (!call.success || call.data.params.name !== bindingName) return null;
  const parsedPayload: unknown = JSON.parse(call.data.params.payload);
  const event = recordedInputEventSchema.safeParse(parsedPayload);
  return event.success ? event.data : null;
}

const tapPointSchema = z.object({ x: z.number(), y: z.number() }).readonly();

export type TapPoint = z.infer<typeof tapPointSchema>;

export function parseTapPoint(value: unknown): TapPoint | null {
  return tapPointSchema.nullable().parse(value);
}

const cdpReplySchema = z
  .object({
    id: z.number().optional(),
    result: z
      .object({
        result: z.object({ value: z.unknown().optional() }).optional(),
        exceptionDetails: z
          .object({ exception: z.object({ description: z.string().optional() }).optional() })
          .optional(),
      })
      .optional(),
    error: z.object({ message: z.string() }).optional(),
  })
  .readonly();

export type CdpReply = z.infer<typeof cdpReplySchema>;

export function parseCdpReply(message: string): CdpReply {
  const parsed: unknown = JSON.parse(message);
  return cdpReplySchema.parse(parsed);
}

export interface TouchTapVerdict {
  readonly isRealTouch: boolean;
  readonly problems: readonly string[];
}

const TOUCH_POINTER = 'touch';

function hasEvent(
  events: readonly RecordedInputEvent[],
  type: string,
  pointerType: string | null,
): boolean {
  return events.some(
    (event) =>
      event.isOnTarget &&
      event.type === type &&
      (pointerType === null || event.pointerType === pointerType),
  );
}

export function judgeTouchTap(
  events: readonly RecordedInputEvent[],
  isLongPress = false,
): TouchTapVerdict {
  const problems = [
    hasEvent(events, 'touchstart', null) ? null : 'no touchstart reached the target',
    hasEvent(events, 'pointerdown', TOUCH_POINTER)
      ? null
      : 'no pointerdown with pointerType touch reached the target',
    isLongPress || hasEvent(events, 'click', TOUCH_POINTER)
      ? null
      : 'no click with pointerType touch reached the target',
  ].filter((problem): problem is string => problem !== null);
  return { isRealTouch: problems.length === 0, problems };
}

export interface TouchTapOptions {
  readonly selector: string;
  readonly socketUrl: string;
  readonly holdMilliseconds: number;
}

export const TAP_HOLD_MILLISECONDS = 60;

export function readFlag(argumentsGiven: readonly string[], name: string): string | undefined {
  const flagIndex = argumentsGiven.indexOf(`--${name}`);
  return flagIndex === -1 ? undefined : argumentsGiven[flagIndex + 1];
}

export function readNumberFlag(
  argumentsGiven: readonly string[],
  name: string,
  fallback: number,
): number {
  const given = Number(readFlag(argumentsGiven, name) ?? Number.NaN);
  return Number.isInteger(given) && given > 0 ? given : fallback;
}

export function parseTouchTapArguments(argumentsGiven: readonly string[]): TouchTapOptions | null {
  const selector = readFlag(argumentsGiven, 'selector') ?? '';
  const socketUrl = readFlag(argumentsGiven, 'socket') ?? '';
  if (selector.length === 0 || socketUrl.length === 0) return null;
  return {
    selector,
    socketUrl,
    holdMilliseconds: readNumberFlag(argumentsGiven, 'hold', TAP_HOLD_MILLISECONDS),
  };
}
