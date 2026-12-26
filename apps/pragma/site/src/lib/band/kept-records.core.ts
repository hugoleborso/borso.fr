import { z } from 'zod';

const changeRecordSchema = z.object({
  key: z.string().min(1),
  memberId: z.string().min(1),
  sequence: z.number(),
  text: z.string(),
});

const savedTextSchema = z.object({ key: z.string(), text: z.string() });

export type ChangeRecord = Readonly<z.infer<typeof changeRecordSchema>>;

// @FollowsBlueprint core-parse-untrusted
export function readChangeRecords(records: readonly unknown[], memberId: string): ChangeRecord[] {
  return records.flatMap((record) => {
    const change = changeRecordSchema.safeParse(record);
    return change.success && change.data.memberId === memberId ? [change.data] : [];
  });
}

// @FollowsBlueprint core-parse-untrusted
export function findSavedText(records: readonly unknown[], key: string): string | null {
  const texts = records.flatMap((record) => {
    const saved = savedTextSchema.safeParse(record);
    return saved.success && saved.data.key === key ? [saved.data.text] : [];
  });
  return texts[0] ?? null;
}
