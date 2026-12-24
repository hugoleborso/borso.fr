import { vi } from 'vitest';

interface TextBoxPixels {
  readonly boxHeight: number;
  readonly textHeight: number;
}

// @FollowsBlueprint test-jsdom-gap-stub
export function stubTextBoxes({ boxHeight, textHeight }: TextBoxPixels): void {
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(boxHeight);
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(textHeight);
}
