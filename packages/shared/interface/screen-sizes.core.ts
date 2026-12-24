export interface ScreenSize {
  readonly width: number;
  readonly height: number;
}

export const PHONE_SIZE: ScreenSize = { width: 375, height: 667 };
export const DESKTOP_SIZE: ScreenSize = { width: 1280, height: 720 };
export const SCREEN_SIZES: readonly ScreenSize[] = [PHONE_SIZE, DESKTOP_SIZE];
