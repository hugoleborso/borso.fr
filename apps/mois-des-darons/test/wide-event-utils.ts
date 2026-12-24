import { z } from 'zod';

const wideEventSchema = z.record(z.string(), z.unknown());

interface WrittenLines {
  readonly mock: { readonly calls: readonly (readonly unknown[])[] };
}

export function readWideEvents(write: WrittenLines): readonly z.infer<typeof wideEventSchema>[] {
  return write.mock.calls
    .map(([line]) => wideEventSchema.parse(JSON.parse(String(line))))
    .filter((written) => 'http.route' in written);
}
