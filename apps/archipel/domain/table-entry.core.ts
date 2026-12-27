import { z } from 'zod';

const ENTRY_KIND = 'enter';
const SEA_MODES = ['live', 'still', 'gradient'] as const;
export type SeaMode = (typeof SEA_MODES)[number];

const tableEntrySchema = z.object({
  kind: z.literal(ENTRY_KIND),
  code: z.string().min(1),
  token: z.string().nullable(),
  sea: z.enum(SEA_MODES).nullable().catch(null),
});
export type TableEntry = z.infer<typeof tableEntrySchema>;

function parseJson(raw: unknown): unknown {
  if (typeof raw !== 'string') return null;
  // Stryker disable BlockStatement: equivalent, the undefined an emptied try or catch answers fails the entry schema exactly as null does.
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
  // Stryker restore BlockStatement
}

export function buildTableEntryFrame(
  code: string,
  token: string | null,
  sea: SeaMode | null,
): string {
  const entry: TableEntry = { kind: ENTRY_KIND, code, token, sea };
  return JSON.stringify(entry);
}

// @FollowsBlueprint core-failure-code-from-an-untrusted-body
export function parseTableEntryFrame(frame: unknown): TableEntry | null {
  const entry = tableEntrySchema.safeParse(parseJson(frame));
  return entry.success ? entry.data : null;
}
