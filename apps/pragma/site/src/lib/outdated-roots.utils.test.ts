import { describe, expect, it } from 'vitest';
import { createOutdatedRoots } from './outdated-roots.utils';

// @FollowsBlueprint test-pure-unit
describe('createOutdatedRoots', () => {
  it('announces a root once, and only when it was outdated', () => {
    const roots = createOutdatedRoots();
    const announced: string[] = [];
    roots.onAnnounced((root) => announced.push(root));

    roots.add('tasks');
    roots.add('tasks');
    roots.announce('songs');
    roots.announce('tasks');
    roots.announce('tasks');

    expect(announced).toEqual(['tasks']);
  });
});
