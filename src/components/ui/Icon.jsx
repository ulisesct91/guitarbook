import {
  ArrowDownUp,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Ellipsis,
  Folder,
  Guitar,
  Hash,
  House,
  ListMusic,
  Maximize,
  Mic,
  Minimize,
  Minus,
  Moon,
  Music,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Star,
  Sun,
  Tag,
  Trash2,
  X,
} from 'lucide-react';

// One icon family (Lucide) with a single stroke width; names stay semantic
// so call sites do not depend on the icon library.
const ICONS = {
  home: House,
  songs: Music,
  add: Plus,
  playlists: ListMusic,
  chords: Guitar,
  sing: Mic,
  settings: Settings,
  star: Star,
  edit: Pencil,
  trash: Trash2,
  search: Search,
  back: ChevronLeft,
  forward: ChevronRight,
  up: ChevronUp,
  down: ChevronDown,
  category: Tag,
  folder: Folder,
  musicKey: Hash,
  sort: ArrowDownUp,
  minus: Minus,
  play: Play,
  pause: Pause,
  expand: Maximize,
  shrink: Minimize,
  close: X,
  sliders: SlidersHorizontal,
  more: Ellipsis,
  check: Check,
  clock: Clock,
  sun: Sun,
  moon: Moon,
};

export default function Icon({ name, size = 22, filled = false, strokeWidth = 1.75 }) {
  const Component = ICONS[name];
  if (!Component) throw new Error(`Unknown icon: ${name}`);
  return (
    <Component
      size={size}
      strokeWidth={strokeWidth}
      fill={filled ? 'currentColor' : 'none'}
      aria-hidden="true"
      focusable="false"
    />
  );
}
