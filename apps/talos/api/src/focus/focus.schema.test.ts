import { describe, expect, it } from 'vitest';
import { focusUpdateSchema } from './focus.schema';

describe('focusUpdateSchema', () => {
  it('accepts up to eight items, past the three recommended', () => {
    const acme = { title: 'Acme' };
    const eight = Array.from({ length: 8 }, () => acme);
    expect(focusUpdateSchema.safeParse({ items: eight }).success).toBe(true);
  });

  it('refuses a ninth item', () => {
    const acme = { title: 'Acme' };
    const nine = Array.from({ length: 9 }, () => acme);
    expect(focusUpdateSchema.safeParse({ items: nine }).success).toBe(false);
  });
});
