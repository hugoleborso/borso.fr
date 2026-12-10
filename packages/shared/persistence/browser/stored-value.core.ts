import { z } from 'zod';

const storedListSchema = z.array(z.unknown());
const storedMapSchema = z.record(z.string(), z.unknown());

// Stryker disable BlockStatement: equivalent mutant, an emptied catch answers undefined, which every schema below refuses exactly like this null.
function parseStoredJson(rawValue: string | null): unknown {
  try {
    return JSON.parse(String(rawValue));
  } catch {
    return null;
  }
}
// Stryker restore BlockStatement

/**
 * @Blueprint core-persisted-slice-parsed-not-trusted
 * @BlueprintName Core Persisted Slice Parsed Rather Than Trusted
 * @BlueprintUsage Use for the pure half of anything read back out of browser storage, where the stored text was written by an older version of the same application.
 * @BlueprintDescription Parses the stored text through the caller's zod schema, because a value written by a build that shipped last month is untrusted input in exactly the way a network response is. A list or a map is parsed one entry at a time and each entry that no longer matches is dropped alone, because parsing it as one block would let one outdated entry empty the whole slice, which is how a single regular with a retired pirate part emptied Skull King's regulars strip. A record keeps its other fields when one field ages, because the schema gives each field a `.catch` default rather than refusing the record. Every site imports these three functions from `@borso/shared/persistence/browser/stored-value`, beside the storage of `@borso/shared/persistence/browser/browser-storage`, so one test covers the parsing for every app with no browser and no stub.
 */
export function parseStoredRecord<Schema extends z.ZodType>(
  rawValue: string | null,
  schema: Schema,
): z.output<Schema> | null {
  const stored = schema.safeParse(parseStoredJson(rawValue));
  return stored.success ? stored.data : null;
}

export function parseStoredList<Schema extends z.ZodType>(
  rawValue: string | null,
  entrySchema: Schema,
): z.output<Schema>[] {
  const stored = storedListSchema.safeParse(parseStoredJson(rawValue));
  if (!stored.success) return [];
  return stored.data
    .map((entry) => entrySchema.safeParse(entry))
    .filter((entry) => entry.success)
    .map((entry) => entry.data);
}

export function parseStoredMap<Schema extends z.ZodType>(
  rawValue: string | null,
  entrySchema: Schema,
): Record<string, z.output<Schema>> {
  const stored = storedMapSchema.safeParse(parseStoredJson(rawValue));
  if (!stored.success) return {};
  return Object.fromEntries(
    Object.entries(stored.data).flatMap(([key, entry]) => {
      const storedEntry = entrySchema.safeParse(entry);
      return storedEntry.success ? [[key, storedEntry.data]] : [];
    }),
  );
}
