export type WalkStep =
  | string
  | { readonly field: string; readonly text: string }
  | { readonly address: string };

export interface WalkedSheet {
  readonly name: string;
  readonly steps: readonly WalkStep[];
}

export interface WalkedScreen {
  readonly route: string;
  readonly name?: string;
  readonly address?: string;
  readonly ids?: Readonly<Record<string, string>>;
  readonly steps?: readonly WalkStep[];
  readonly shows?: string;
  readonly isSignedOut?: boolean;
  readonly sheets?: readonly WalkedSheet[];
}

export interface RouteLeftOut {
  readonly route: string;
  readonly because: string;
}

export interface LinkedId {
  readonly on: string;
  readonly route: string;
  readonly within?: string;
}

export interface ScreenWalk {
  readonly signIn?: { readonly path: string; readonly steps: readonly WalkStep[] };
  readonly ids?: Readonly<Record<string, LinkedId>>;
  readonly screens: readonly WalkedScreen[];
  readonly leftOut: readonly RouteLeftOut[];
  readonly wrongScreens: readonly string[];
  readonly readBatchPath?: string;
  readonly longTexts: Readonly<Record<string, number>>;
}

export const LONG_NAME = 60;
export const LONG_NOTE = 500;
