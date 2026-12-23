import { describe, expect, it } from 'vitest';
import { goalChangeSchema, meToolInputSchema, portraitChangeSchema } from './me.schema';

// @FollowsBlueprint test-pure-unit
describe('goalChangeSchema', () => {
  it('takes a goal inside the bounds a sign-up has', () => {
    expect(goalChangeSchema.parse({ goalPoints: 9_999 })).toEqual({ goalPoints: 9_999 });
    expect(goalChangeSchema.safeParse({ goalPoints: 10_000 }).success).toBe(false);
  });

  it('changes nothing but the goal', () => {
    expect(goalChangeSchema.safeParse({ goalPoints: 300, isAdmin: true }).success).toBe(false);
  });
});

describe('portraitChangeSchema', () => {
  it('takes the key of an uploaded photo and nothing beside it', () => {
    expect(portraitChangeSchema.parse({ objectKey: 'portraits/m/a.jpg' })).toEqual({
      objectKey: 'portraits/m/a.jpg',
    });
    expect(portraitChangeSchema.safeParse({ objectKey: '' }).success).toBe(false);
    expect(portraitChangeSchema.safeParse({ objectKey: 'a', memberId: 'b' }).success).toBe(false);
  });
});

describe('meToolInputSchema', () => {
  it('asks for nobody, since a tool reads only the member it acts for', () => {
    expect(meToolInputSchema.safeParse({}).success).toBe(true);
    expect(meToolInputSchema.safeParse({ member: 'Papa Poule' }).success).toBe(false);
  });
});
