// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const TITLE = 'Bonne journée';

async function openPage(): Promise<HTMLElement> {
  document.body.innerHTML = `<h1 id="title">${TITLE}</h1><img id="photo" />`;
  vi.resetModules();
  await import('./sisters-page.setup');
  const photo = document.getElementById('photo');
  if (photo === null) throw new Error('#photo not found');
  return photo;
}

function endAnimation(photo: HTMLElement, animationName: string): void {
  photo.dispatchEvent(Object.assign(new Event('animationend'), { animationName }));
}

// @FollowsBlueprint test-component-render
describe('the page for the sisters', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    return () => {
      vi.useRealTimers();
    };
  });

  it('cuts the title in letters and still reads it whole', async () => {
    await openPage();
    const title = document.getElementById('title');
    expect(title?.textContent).toBe(TITLE);
    expect(title?.getAttribute('aria-label')).toBe(TITLE);
    expect(document.querySelectorAll('.word[aria-hidden="true"]')).toHaveLength(2);
    expect(document.querySelectorAll('.letter')).toHaveLength(12);
  });

  it('rains thirty decorations', async () => {
    await openPage();
    expect(document.querySelectorAll('.poop > img[src*="poop.png"]')).toHaveLength(30);
  });

  it('bursts where the photo is tapped, then clears the pieces', async () => {
    const photo = await openPage();
    photo.dispatchEvent(new MouseEvent('pointerdown', { clientX: 40, clientY: 50 }));
    const pieces = document.querySelectorAll<HTMLElement>('.burst');
    expect(pieces).toHaveLength(14);
    expect(pieces[0]?.style.getPropertyValue('--x')).toBe('40px');
    vi.advanceTimersByTime(1200);
    expect(document.querySelectorAll('.burst')).toHaveLength(0);
  });

  it('squishes the photo until that animation ends', async () => {
    const photo = await openPage();
    photo.dispatchEvent(new MouseEvent('pointerdown'));
    endAnimation(photo, 'image-wobble');
    expect(photo.classList).toContain('is-squished');
    endAnimation(photo, 'image-squish');
    expect(photo.classList).not.toContain('is-squished');
  });
});
