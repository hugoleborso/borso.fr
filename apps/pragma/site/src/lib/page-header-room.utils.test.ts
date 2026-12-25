import { describe, expect, it } from 'vitest';
import { hasRoomForList } from './page-header-room.utils';

describe('hasRoomForList', () => {
  it('holds while a row of the list stays whole between the header and the buttons', () => {
    expect(hasRoomForList({ headerHeight: 291, noticeHeight: 57, screenHeight: 568 })).toBe(true);
    expect(hasRoomForList({ headerHeight: 292, noticeHeight: 57, screenHeight: 568 })).toBe(false);
  });

  it('holds on a page without a header, whatever its height', () => {
    expect(hasRoomForList({ headerHeight: 0, noticeHeight: 57, screenHeight: 100 })).toBe(true);
  });
});
