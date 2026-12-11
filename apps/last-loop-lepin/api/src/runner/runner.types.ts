export interface Runner {
  readonly editionSlug: string;
  readonly slug: string;
  readonly displayName: string;
  readonly photoKey: string | null;
  readonly bib: number | null;
}

export type RunnerKind = 'solo' | 'relay';

export interface ConfirmedRunner extends Runner {
  readonly bib: number;
  readonly kind: RunnerKind;
  readonly accountId: string;
  readonly teamId: string | null;
}

export interface RunnerParticipation {
  readonly slug: string;
  readonly kind: RunnerKind | null;
  readonly accountId: string | null;
  readonly teamId: string | null;
}
