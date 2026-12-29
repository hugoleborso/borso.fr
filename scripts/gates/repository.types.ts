export interface Change {
  readonly kind: 'added' | 'edited' | 'removed' | 'moved';
  readonly path: string;
}

export interface Branch {
  readonly name: string;
  readonly hasShipped: boolean;
}

export interface CommandRun {
  readonly status: number;
  readonly output: string;
}

export interface Repository {
  readonly list: (pattern: RegExp) => readonly string[];
  readonly read: (path: string) => string;
  readonly readStaged: (path: string) => string;
  readonly has: (path: string) => boolean;
  readonly ignores: (path: string) => boolean;
  readonly isOnMain: (path: string) => boolean;
  readonly isAddedByBranch: (path: string) => boolean;
  readonly listChanges: () => readonly Change[];
  readonly listTouchedLines: () => readonly string[];
  readonly readBranch: () => Branch;
  readonly run: (command: string, commandArguments: readonly string[]) => CommandRun;
}
