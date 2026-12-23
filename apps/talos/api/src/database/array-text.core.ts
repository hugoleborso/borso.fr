const ARRAY_TOKEN = /"((?:[^"\\]|\\.)*)"|[{}]|[^{},"]+/gsu;
const EXPLICIT_BOUNDS = /^\[[^=]*\]=/u;
const ESCAPED_CHARACTER = /\\(.)/gsu;
const NULL_ELEMENT = 'NULL';
const JSON_BRACKETS: ReadonlyMap<string, string> = new Map([
  ['{', '['],
  ['}', ']'],
]);

export type ElementEncoder = (element: string) => string;

export function encodeNumber(element: string): string {
  return JSON.stringify(Number(element));
}

export function encodeWholeNumber(element: string): string {
  return Number.isSafeInteger(Number(element)) ? element : JSON.stringify(element);
}

function parseElements(text: string, encodeElement: ElementEncoder): unknown {
  const arrayAsJson = text.replace(ARRAY_TOKEN, (token: string, quoted: string | undefined) => {
    if (quoted !== undefined) return encodeElement(quoted.replace(ESCAPED_CHARACTER, '$1'));
    if (token === NULL_ELEMENT) return 'null';
    return JSON_BRACKETS.get(token) ?? encodeElement(token);
  });
  const elements: unknown = JSON.parse(arrayAsJson);
  return elements;
}

// @FollowsBlueprint core-projection
export function parseArrayText(text: string, encodeElement: ElementEncoder): unknown {
  const withoutBounds = text.replace(EXPLICIT_BOUNDS, '');
  const elements = parseElements(withoutBounds, encodeElement);
  return withoutBounds === text ? elements : [elements];
}
