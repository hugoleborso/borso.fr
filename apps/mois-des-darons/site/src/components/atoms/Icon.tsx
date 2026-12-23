import {
  ClipboardList,
  Eye,
  EyeOff,
  Hammer,
  KeyRound,
  type LucideIcon,
  RotateCw,
  Ruler,
  ScrollText,
  Stamp,
  Trophy,
  UserRound,
  UserRoundPlus,
  Wrench,
  X,
} from 'lucide-react';

const ICONS = {
  close: X,
  feed: ScrollText,
  hammer: Hammer,
  hide: EyeOff,
  join: UserRoundPlus,
  member: UserRound,
  retry: RotateCw,
  ruler: Ruler,
  show: Eye,
  'sign-in': KeyRound,
  stamp: Stamp,
  standings: Trophy,
  tasks: ClipboardList,
  wrench: Wrench,
} as const satisfies Readonly<Record<string, LucideIcon>>;

export type IconName = keyof typeof ICONS;

interface IconProps {
  readonly name: IconName;
  readonly className?: string;
  readonly strokeWidth?: number;
}

// @FollowsBlueprint atom-icon-registry
export function Icon({ name, className = 'size-5', strokeWidth = 2 }: IconProps) {
  const Glyph = ICONS[name];
  return <Glyph aria-hidden="true" className={className} strokeWidth={strokeWidth} />;
}
