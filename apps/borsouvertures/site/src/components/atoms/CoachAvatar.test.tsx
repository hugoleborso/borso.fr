import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@/i18n/i18n';
import { COACH_CHARACTERS } from '@/coach/coach-character.core';
import { COACH_ARMS } from '@/coach/coach-figure.core';
import { CoachAvatar } from './CoachAvatar';

const MOODS = ['calm', 'happy', 'fired-up', 'worried', 'proud', 'sleepy'] as const;

// @FollowsBlueprint test-component-render
describe('CoachAvatar', () => {
  it('names every character in every mood, and draws its arms in that pose', () => {
    for (const { id, name } of Object.values(COACH_CHARACTERS)) {
      for (const mood of MOODS) {
        const { container, unmount } = render(<CoachAvatar characterId={id} mood={mood} />);
        expect(screen.getByRole('img').getAttribute('aria-label')).toContain(name);
        expect(container.innerHTML).toContain(COACH_ARMS[id][mood].left);
        unmount();
      }
    }
  });

  it('mirrors the flame only when its stick is held on the left', () => {
    const { container, rerender } = render(<CoachAvatar characterId="flame" mood="calm" />);
    const readTransform = () => container.querySelector('svg > g')?.getAttribute('transform');
    expect(readTransform()).toBeFalsy();
    rerender(<CoachAvatar characterId="flame" mood="calm" stickPose="upright-right" />);
    expect(readTransform()).toBeFalsy();
    rerender(<CoachAvatar characterId="flame" mood="calm" stickPose="upright-left" />);
    expect(readTransform()).toContain('scale(-1 1)');
  });
});
