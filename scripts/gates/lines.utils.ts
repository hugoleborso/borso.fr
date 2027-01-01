export interface NumberedLine {
  readonly line: number;
  readonly text: string;
}

export function numberLines(text: string): NumberedLine[] {
  return text.split('\n').map((lineText, index) => ({ line: index + 1, text: lineText }));
}

export function removeQuotedText(text: string): string {
  return text.replace(/`[^`]*`|"[^"]*"|“[^”]*”/gu, '');
}

export function countLineAt(text: string, offset: number): number {
  return text.slice(0, offset).split('\n').length;
}

export function listFileMentions(
  path: string,
  text: string,
  pattern: RegExp,
): { readonly at: string; readonly file: string; readonly named: string }[] {
  return numberLines(text).flatMap(({ line, text: lineText }) =>
    [...lineText.matchAll(pattern)].map(([, named = '']) => ({
      at: `${path}:${line}`,
      file: path,
      named,
    })),
  );
}
