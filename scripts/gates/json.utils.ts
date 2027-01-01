type JsonObject = Readonly<Record<string, unknown>>;

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null;
}

export function readObject(value: unknown): JsonObject {
  return isJsonObject(value) ? value : {};
}
