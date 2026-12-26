// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { buttonVariants } from '../components/atoms/button.variants';
import { CountBadge } from '../components/atoms/CountBadge';
import { SegmentedFilter } from '../components/molecules/SegmentedFilter';

const TOKENS = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'tokens.css'), 'utf8');

// @FollowsBlueprint test-pure-unit
describe('the text of every screen', () => {
  afterEach(cleanup);

  it('breaks a web address that is longer than its line, so no page moves sideways', () => {
    const body = /\n {2}body \{([^}]*)\}/.exec(TOKENS)?.[1];
    expect(body).toContain('overflow-wrap: anywhere;');
  });

  it('keeps that rule in every component', () => {
    const sources = import.meta.glob<string>('../components/**/*.tsx', {
      query: '?raw',
      import: 'default',
      eager: true,
    });
    const overriding = Object.entries(sources)
      .filter(([file, source]) => !file.endsWith('.test.tsx') && /\bbreak-words\b/.test(source))
      .map(([file]) => file);
    expect(overriding).toStrictEqual([]);
  });

  it('never cuts the word of a button or a count in two, and gives it the room on a narrow phone', () => {
    const classNames = buttonVariants().split(' ');
    expect(classNames).toContain('wrap-normal');
    expect(classNames.some((name) => /^max-\[[\d.]+rem\]:px-/u.test(name))).toBe(true);
    const { container } = render(
      createElement(CountBadge, { count: 18, label: '18 propositions à trancher' }),
    );
    expect(container.firstElementChild?.classList.contains('whitespace-nowrap')).toBe(true);
  });

  it('writes the tabs smaller on a narrow phone, where three long words share the line', () => {
    render(
      createElement(SegmentedFilter, {
        label: 'Filtre',
        options: [{ value: 'learnings', label: 'Apprentissages' }],
        selected: null,
        onSelected: () => undefined,
      }),
    );
    expect(screen.getByRole('button').className).toMatch(/max-\[[\d.]+rem\]:text-label/u);
  });
});
