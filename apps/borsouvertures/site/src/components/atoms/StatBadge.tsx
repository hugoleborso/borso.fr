import type { ComponentType } from 'react';
import type { ValueByFlag } from '@/lib/componentTable.types';
import { DISPLAY_CLASS } from './display-styles';
import { FlameArt } from './FlameArt';

export type StatBadgeKind = 'flame' | 'level';

interface StatBadgeProps {
  kind: StatBadgeKind;
  name: string;
  label: string;
  value: string;
  isLit?: boolean;
}

type StatBadgeFaceProps = Omit<StatBadgeProps, 'kind'>;

const BADGE_CLASS =
  'inline-flex items-center justify-center shrink-0 min-h-13.5 border-(length:--border-chip) border-outline animate-arrive';

const FLAME_CLASS =
  BADGE_CLASS +
  ' gap-1 px-(--pad-flame) -rotate-(--tilt-badge) rounded-chip bg-chip-flame text-on-chip-flame shadow-chip-flame';
const FLAME_VALUE_CLASS = DISPLAY_CLASS + ' text-3xl leading-none';

const LEVEL_CLASS =
  BADGE_CLASS +
  ' [flex-direction:var(--flow-level)] gap-(--gap-level) min-w-13.5 px-(--pad-level) rotate-(--tilt-badge) rounded-level bg-chip-level text-on-chip-level shadow-chip-level';
const LEVEL_VALUE_CLASS = DISPLAY_CLASS + ' text-2xl leading-none';

const FLAME_ART_CLASS_BY_LIT: ValueByFlag<string> = {
  true: 'size-8',
  false: 'size-8 grayscale opacity-50',
};

function FlameFace({ name, value, isLit = true }: StatBadgeFaceProps) {
  return (
    <span role="img" aria-label={name} className={FLAME_CLASS}>
      <span className={FLAME_ART_CLASS_BY_LIT[`${isLit}`]}>
        <FlameArt />
      </span>
      <span className={FLAME_VALUE_CLASS}>{value}</span>
    </span>
  );
}

function LevelFace({ name, label, value }: StatBadgeFaceProps) {
  return (
    <span role="img" aria-label={name} className={LEVEL_CLASS}>
      <span className="text-xs font-bold leading-none">{label}</span>
      <span className={LEVEL_VALUE_CLASS}>{value}</span>
    </span>
  );
}

const FACE_BY_KIND: Record<StatBadgeKind, ComponentType<StatBadgeFaceProps>> = {
  flame: FlameFace,
  level: LevelFace,
};

// @FollowsBlueprint atom-lookup-variants
export function StatBadge({ kind, ...face }: StatBadgeProps) {
  const Face = FACE_BY_KIND[kind];
  return <Face {...face} />;
}
