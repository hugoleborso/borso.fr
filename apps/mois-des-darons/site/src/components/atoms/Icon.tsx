import {
  Bell,
  CalendarDays,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Flame,
  Gem,
  HeartPulse,
  Image,
  KeyRound,
  ListChecks,
  Lock,
  LogOut,
  type LucideIcon,
  Moon,
  Newspaper,
  Pencil,
  PiggyBank,
  Plus,
  Repeat,
  RotateCw,
  Scale,
  Share,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Target,
  Trophy,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react';

const ICONS = {
  add: Plus,
  admin: ShieldCheck,
  alert: Bell,
  assistant: Sparkles,
  back: ChevronLeft,
  camera: Camera,
  close: X,
  copy: Copy,
  day: CalendarDays,
  done: Check,
  edit: Pencil,
  errands: ShoppingCart,
  feed: Newspaper,
  goal: Target,
  health: HeartPulse,
  hide: EyeOff,
  me: UserRound,
  money: PiggyBank,
  open: ChevronRight,
  password: KeyRound,
  photo: Image,
  private: Lock,
  ratio: Scale,
  repeated: Repeat,
  rare: Gem,
  retry: RotateCw,
  share: Share,
  show: Eye,
  'sign-out': LogOut,
  sleep: Moon,
  standings: Trophy,
  streak: Flame,
  tasks: ListChecks,
  team: UsersRound,
  time: Clock,
} as const satisfies Readonly<Record<string, LucideIcon>>;

export type IconName = keyof typeof ICONS;

interface IconProps {
  readonly name: IconName;
  readonly className?: string;
  readonly strokeWidth?: number;
}

// @FollowsBlueprint atom-icon-registry
export function Icon({ name, className = 'size-6', strokeWidth = 2 }: IconProps) {
  const Glyph = ICONS[name];
  return <Glyph aria-hidden="true" className={className} strokeWidth={strokeWidth} />;
}
