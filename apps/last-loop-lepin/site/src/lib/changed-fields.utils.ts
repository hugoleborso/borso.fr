import { evaluate } from '@tanstack/react-form';

export interface EditedRecord<Stored, Values extends object> {
  readonly seen: Stored;
  readonly edited: Values;
}

// @FollowsBlueprint utils-pure-module
export function pickChangedFields<Values extends object>(
  opened: Values,
  edited: Values,
): Partial<Values> {
  const changed: Partial<Values> = {};
  for (const field in edited) {
    if (!evaluate(opened[field], edited[field])) changed[field] = edited[field];
  }
  return changed;
}

export function nameWhatWasSeen<Body extends object>(
  original: object,
  body: Body,
  fields: readonly string[] = Object.keys(body),
): Body & { seen: Record<string, unknown> } {
  const seen = Object.fromEntries(
    fields.map((field): [string, unknown] => [field, Reflect.get(original, field) ?? null]),
  );
  return { ...body, seen };
}

export interface RecordAnswer<Stored> {
  readonly stored: Stored;
  readonly refusal: Error | null;
}

export function reopenRecord<Stored, Values extends object>(
  sent: EditedRecord<Stored, Values>,
  current: Values,
  { stored, refusal }: RecordAnswer<Stored>,
  readValues: (record: Stored) => Values,
): EditedRecord<Stored, Values> {
  const settled = refusal === null ? sent.edited : readValues(sent.seen);
  return {
    seen: stored,
    edited: { ...readValues(stored), ...pickChangedFields(settled, current) },
  };
}
