import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Ban,
  Castle,
  ChartColumn,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Crown,
  Dices,
  DoorOpen,
  Eye,
  Hammer,
  Hourglass,
  History,
  House,
  Link2Off,
  Landmark,
  Languages,
  Lock,
  LogIn,
  LogOut,
  type LucideIcon,
  MapIcon,
  Menu,
  Minus,
  Move,
  PackageX,
  Pause,
  Play,
  Repeat,
  Rewind,
  Plus,
  RotateCcw,
  Sailboat,
  ScrollText,
  Send,
  Settings,
  Share2,
  SkipForward,
  Smile,
  Timer,
  Trash2,
  Trophy,
  Undo2,
  UserPlus,
  UserRound,
  Users,
  UserX,
  WandSparkles,
  Wifi,
  WifiOff,
  X,
  Zap,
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
  'arrow-left': ArrowLeft,
  'arrow-right': ArrowRight,
  'arrow-up-right': ArrowUpRight,
  ban: Ban,
  castle: Castle,
  'chart-column': ChartColumn,
  check: Check,
  'check-check': CheckCheck,
  'chevron-down': ChevronDown,
  'chevron-right': ChevronRight,
  clock: Clock,
  copy: Copy,
  crown: Crown,
  dices: Dices,
  'door-open': DoorOpen,
  eye: Eye,
  hammer: Hammer,
  hourglass: Hourglass,
  history: History,
  house: House,
  'link-2-off': Link2Off,
  landmark: Landmark,
  languages: Languages,
  lock: Lock,
  'log-in': LogIn,
  'log-out': LogOut,
  map: MapIcon,
  menu: Menu,
  minus: Minus,
  move: Move,
  'package-x': PackageX,
  pause: Pause,
  play: Play,
  repeat: Repeat,
  rewind: Rewind,
  plus: Plus,
  'rotate-ccw': RotateCcw,
  sailboat: Sailboat,
  'scroll-text': ScrollText,
  send: Send,
  settings: Settings,
  'share-2': Share2,
  'skip-forward': SkipForward,
  smile: Smile,
  timer: Timer,
  'trash-2': Trash2,
  trophy: Trophy,
  'undo-2': Undo2,
  'user-plus': UserPlus,
  'user-round': UserRound,
  'user-x': UserX,
  users: Users,
  'wand-sparkles': WandSparkles,
  wifi: Wifi,
  'wifi-off': WifiOff,
  x: X,
  zap: Zap,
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
