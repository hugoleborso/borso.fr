import { describe, expect, it } from 'vitest';
import { blankTitleLine } from './brain-page-title.core';

describe('blankTitleLine', () => {
  it('blanks the first-level heading that opens a page', () => {
    expect(blankTitleLine('# Jardin\n\n## En bref\n')).toBe('\n\n## En bref\n');
    expect(blankTitleLine('# Jardin')).toBe('');
  });

  it('blanks a title below other text, and keeps the paragraphs around it apart', () => {
    expect(blankTitleLine('Une note.\n# Serre\nVitres.')).toBe('Une note.\n\nVitres.');
  });

  it('blanks the first of two titles, the one the header shows', () => {
    expect(blankTitleLine('# Serre\n# Vitres')).toBe('\n# Vitres');
  });

  it('keeps a page without a first-level heading as written', () => {
    expect(blankTitleLine('Un # dièse\n## En bref\n')).toBe('Un # dièse\n## En bref\n');
    expect(blankTitleLine('```\nnpm test')).toBe('```\nnpm test');
  });

  it('keeps a comment inside a code block, and blanks a title below a closed one', () => {
    expect(blankTitleLine('```sh\n# installer\n```')).toBe('```sh\n# installer\n```');
    expect(blankTitleLine('```sh\nls\n```\n# Serre')).toBe('```sh\nls\n```\n');
  });
});
