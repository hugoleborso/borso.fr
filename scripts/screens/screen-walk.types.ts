export type ScreenData = 'usual' | 'extreme' | 'none';
export type Condition = 'plain' | 'banner' | 'offline' | 'new version';

export type WalkStep =
  | string
  | { readonly field: string; readonly text: string }
  | { readonly key: string }
  | { readonly press: string }
  | { readonly select: string; readonly option: string }
  | { readonly run: string; readonly on?: string };

export interface WalkedSheet {
  readonly name: string;
  readonly steps: readonly WalkStep[];
  readonly shows?: string;
  readonly answers?: Answers;
  readonly data?: readonly ScreenData[];
}

export interface WalkedScreen {
  readonly route?: string;
  readonly name: string;
  readonly address: string;
  readonly steps?: readonly WalkStep[];
  readonly shows?: string;
  readonly isLoading?: boolean;
  readonly isFailed?: boolean;
  readonly isLive?: boolean;
  readonly isOpenedByMember?: boolean;
  readonly landsOn?: string;
  readonly now?: string;
  readonly answers?: Answers;
  readonly device?: Readonly<Record<string, string>>;
  readonly data?: readonly ScreenData[];
  readonly conditions?: readonly Exclude<Condition, 'new version'>[];
  readonly keptFull?: readonly string[];
  readonly sheets?: readonly WalkedSheet[];
}

export const screen = (
  name: string,
  address: string,
  rest: Partial<WalkedScreen> = {},
): WalkedScreen => ({ name, address, ...rest });

export interface RouteLeftOut {
  readonly route: string;
  readonly because: string;
}

export interface AskedOf {
  readonly params: Readonly<Record<string, string>>;
  readonly query: URLSearchParams;
  readonly body: unknown;
  readonly data: ScreenData;
}

export interface Refusal {
  readonly refusedWith: number;
  readonly body: unknown;
}

export type Answers = Readonly<Record<string, (asked: AskedOf) => unknown>>;

export interface BatchedReads {
  readonly route: string;
  readonly listPaths: (body: unknown) => readonly string[];
  readonly join: (answers: readonly { status: number; body: string }[]) => unknown;
}

export interface WalkedSocket {
  readonly path: string;
  readonly greet: (data: ScreenData, address: string) => readonly unknown[];
  readonly reply?: (message: string, data: ScreenData) => readonly unknown[];
}

export interface WalkedMember {
  readonly opensFirst?: string;
  readonly answers?: Answers;
  readonly query: readonly string[];
  readonly isSignedIn: (read: unknown) => boolean;
}

export interface ScreenWalk {
  readonly has3dDecorOnly?: boolean;
  readonly now: string;
  readonly screens: readonly WalkedScreen[];
  readonly routes?: Readonly<Record<string, string>>;
  readonly leftOut: readonly RouteLeftOut[];
  readonly answers: Answers;
  readonly batch?: BatchedReads;
  readonly socket?: WalkedSocket;
  readonly device?: Readonly<Record<string, string>>;
  readonly member?: WalkedMember;
  readonly banner?: { readonly steps: readonly WalkStep[]; readonly shows: string };
  readonly longestTexts: Readonly<Record<string, number>>;
  readonly keptFull?: readonly string[];
  readonly wrongScreens: readonly string[];
}

export function refuse(refusedWith: number, body: unknown = {}): Refusal {
  return { refusedWith, body };
}
