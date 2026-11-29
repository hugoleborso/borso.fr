import { describe, expect, it } from 'vitest';
import {
  contextQuerySchema,
  draftInputSchema,
  frictionInputSchema,
  searchToolInputSchema,
  skillInputSchema,
  todoInputSchema,
  neighboursQuerySchema,
  pathQuerySchema,
  searchQuerySchema,
  sqlBodySchema,
  stateQuerySchema,
} from './agent.schema';

describe('agent query schemas', () => {
  it('defaults the context budget to 80000 bytes and reads it from the query string', () => {
    expect(contextQuerySchema.parse({})).toEqual({ budget: 80_000 });
    expect(contextQuerySchema.parse({ budget: '1200' })).toEqual({ budget: 1200 });
    expect(contextQuerySchema.safeParse({ budget: '0' }).success).toBe(false);
  });

  it('caps a search at 50 results and defaults to 20', () => {
    expect(searchQuerySchema.parse({ q: 'Acme' })).toEqual({ q: 'Acme', limit: 20 });
    expect(searchQuerySchema.safeParse({ q: 'Acme', limit: '51' }).success).toBe(false);
    expect(searchQuerySchema.safeParse({ q: '  ' }).success).toBe(false);
  });

  it('walks the graph one to three hops deep on a calendar date', () => {
    expect(neighboursQuerySchema.parse({ slug: 'a' })).toEqual({ slug: 'a', depth: 1 });
    expect(neighboursQuerySchema.safeParse({ slug: 'a', depth: '4' }).success).toBe(false);
    expect(pathQuerySchema.safeParse({ from: 'a', to: 'b', date: '2026-10' }).success).toBe(false);
  });

  it('requires a query and a key', () => {
    expect(sqlBodySchema.safeParse({ query: '' }).success).toBe(false);
    expect(stateQuerySchema.safeParse({}).success).toBe(false);
  });
});

describe('assistant tool inputs', () => {
  it('names the search field query and keeps the route limits', () => {
    expect(searchToolInputSchema.parse({ query: 'Acme' })).toEqual({ query: 'Acme', limit: 20 });
    expect(searchToolInputSchema.safeParse({ query: 'Acme', limit: 51 }).success).toBe(false);
  });

  it('trims a friction and refuses an empty field or one over 500 characters', () => {
    expect(frictionInputSchema.parse({ what: ' a ', cause: 'b', culprit: 'c' })).toEqual({
      what: 'a',
      cause: 'b',
      culprit: 'c',
    });
    expect(frictionInputSchema.safeParse({ what: ' ', cause: 'b', culprit: 'c' }).success).toBe(
      false,
    );
    expect(
      frictionInputSchema.safeParse({ what: 'a'.repeat(501), cause: 'b', culprit: 'c' }).success,
    ).toBe(false);
  });

  it('keeps a skill name short enough that its whole slug fits the 500 characters of a slug', () => {
    expect(skillInputSchema.safeParse({ name: 'a'.repeat(487) }).success).toBe(true);
    expect(skillInputSchema.safeParse({ name: 'a'.repeat(488) }).success).toBe(false);
    expect(skillInputSchema.safeParse({ name: '' }).success).toBe(false);
  });

  it('takes a todo on a known list with a calendar due date', () => {
    expect(todoInputSchema.safeParse({ text: 'a', list: 'work' }).success).toBe(true);
    expect(todoInputSchema.safeParse({ text: 'a', list: 'courses' }).success).toBe(false);
    expect(todoInputSchema.safeParse({ text: 'a', dueDate: 'demain' }).success).toBe(false);
  });

  it('lets a draft go without a subject but not without a channel', () => {
    expect(draftInputSchema.safeParse({ channel: 'mail', recipients: '', body: '' }).success).toBe(
      true,
    );
    expect(draftInputSchema.safeParse({ channel: ' ', recipients: '', body: '' }).success).toBe(
      false,
    );
  });
});
