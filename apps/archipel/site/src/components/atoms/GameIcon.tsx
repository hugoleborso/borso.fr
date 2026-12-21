import {
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  Check,
  CheckCheck,
  Clock,
  Crown,
  Eye,
  Link2Off,
  Lock,
  type LucideIcon,
  Menu,
  Move,
  PackageX,
  Sailboat,
  ScrollText,
  SkipForward,
  SmilePlus,
  Trash2,
  Undo2,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { GAME_ICON_PATHS } from './game-icon-paths.core';
import {
  ICON_OF_CONCEPT,
  type IconConcept,
  isLucideSource,
  type LucideIconName,
} from './game-icons.core';

const LUCIDE_COMPONENTS: Readonly<Record<LucideIconName, LucideIcon>> = {
  'arrow-down-left': ArrowDownLeft,
  'arrow-up-right': ArrowUpRight,
  ban: Ban,
  check: Check,
  'check-check': CheckCheck,
  clock: Clock,
  crown: Crown,
  eye: Eye,
  'link-2-off': Link2Off,
  lock: Lock,
  menu: Menu,
  move: Move,
  'package-x': PackageX,
  sailboat: Sailboat,
  'scroll-text': ScrollText,
  'skip-forward': SkipForward,
  'smile-plus': SmilePlus,
  'trash-2': Trash2,
  'undo-2': Undo2,
  'user-x': UserX,
  users: Users,
  x: X,
};

const GAME_ICON_VIEW_BOX = '0 0 512 512';
const LUCIDE_STROKE_WIDTH = 2.25;

interface GameIconProps {
  readonly concept: IconConcept;
  readonly size: number;
  readonly color?: string;
  readonly x?: number;
  readonly y?: number;
  readonly className?: string;
}

// @FollowsBlueprint atom-icon-registry
export function GameIcon({ concept, size, color, x, y, className }: GameIconProps) {
  const source = ICON_OF_CONCEPT[concept];
  const style = { color };
  const isLucide = isLucideSource(source);
  if (isLucide) {
    const Glyph = LUCIDE_COMPONENTS[source.name];
    return (
      <Glyph
        size={size}
        x={x}
        y={y}
        strokeWidth={LUCIDE_STROKE_WIDTH}
        className={className}
        style={style}
        aria-hidden="true"
        data-icon={concept}
      />
    );
  }
  return (
    <svg
      width={size}
      height={size}
      x={x}
      y={y}
      viewBox={GAME_ICON_VIEW_BOX}
      className={className}
      style={style}
      aria-hidden="true"
      data-icon={concept}
    >
      <path fill="currentColor" d={GAME_ICON_PATHS[source.name]} />
    </svg>
  );
}
