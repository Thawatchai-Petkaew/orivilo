import type { SVGProps } from "react";
import {
  Activity,
  ArrowUp,
  AtSign,
  Book,
  BookOpen,
  Check,
  Clock,
  Compass,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleCheck,
  CircleSmall,
  CircleDashed,
  CircleDotDashed,
  Copy,
  Ellipsis,
  Eye,
  EyeOff,
  Group,
  Hand,
  History,
  Info,
  Keyboard,
  Link,
  ListTodo,
  LoaderCircle,
  Lock,
  LocateFixed,
  LockOpen,
  Map as MapGlyph,
  Maximize,
  Maximize2,
  Menu,
  MessageSquare,
  Minus,
  Moon,
  PenLine,
  MousePointer2,
  OctagonX,
  PanelLeftOpen,
  PanelRightOpen,
  Plus,
  Redo2,
  RotateCcw,
  Scale,
  Search,
  Shapes,
  Sparkles,
  Square,
  StickyNote,
  Sun,
  TextCursorInput,
  Trash,
  TriangleAlert,
  Undo2,
  Unlink,
  Upload,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
// The kinds of a framed node and who made its content (ORV-380).
import {
  Flag,
  Gem,
  Users,
  Target,
  Smile,
  Network,
  Lightbulb,
  Tag,
  Droplet,
  Type,
  Hexagon,
  Quote,
  LayoutGrid,
  MonitorSmartphone,
  Ruler,
} from "lucide-react";

/**
 * Icons, in the order DESIGN.md §6 sets (ORV-55): Lucide first, a glyph drawn here second,
 * a new drawing only when neither has one. Every icon is decorative: `aria-hidden` and
 * `currentColor`; the control that shows one carries the accessible name. Components import
 * icons from this file only, never from `lucide-react` directly (lint), so the defaults below
 * hold everywhere and only the named glyphs reach the bundle.
 *
 * Every glyph is Lucide today. A glyph Lucide lacks is drawn here as inline SVG on a 20 grid,
 * stroke 2, round caps and joins, `currentColor`, `aria-hidden`.
 */
export type IconProps = Omit<SVGProps<SVGSVGElement>, "children">;

/**
 * Lucide draws on a 24 grid; ours used a 20 grid at stroke 2. Stroke 2.4 on 24 keeps the same
 * weight relative to the icon's size, so a 16 px icon still reads at about 1.6 px.
 */
const STROKE = 2.4;

function lucide(Glyph: LucideIcon, name: string) {
  function Icon(props: IconProps) {
    return <Glyph aria-hidden focusable={false} strokeWidth={STROKE} {...props} />;
  }
  Icon.displayName = name;
  return Icon;
}

export const CheckIcon = lucide(Check, "CheckIcon");
export const MinusIcon = lucide(Minus, "MinusIcon");
/** The chosen radio item in a menu (ORV-78): a small disc in the current ink. */
export const RadioDotIcon = lucide(CircleSmall, "RadioDotIcon");
export const ChevronDownIcon = lucide(ChevronDown, "ChevronDownIcon");
/** Previous month in a calendar (ORV-231); the order of DESIGN.md §6 puts Lucide first. */
export const ChevronLeftIcon = lucide(ChevronLeft, "ChevronLeftIcon");
/** Next month in a calendar (ORV-231). */
export const ChevronRightIcon = lucide(ChevronRight, "ChevronRightIcon");
/** A three-quarter ring; the `ds-spin` recipe class turns it. */
export const SpinnerIcon = lucide(LoaderCircle, "SpinnerIcon");
export const CloseIcon = lucide(X, "CloseIcon");
export const WarningIcon = lucide(TriangleAlert, "WarningIcon");
/** An octagon with an X: a failure, drawn apart from the triangle of a warning and the circle of info (ORV-222). */
export const DangerIcon = lucide(OctagonX, "DangerIcon");
/** A circle with an i: neutral information, drawn apart from the failure glyph (ORV-222). */
export const InfoIcon = lucide(Info, "InfoIcon");
export const LockIcon = lucide(Lock, "LockIcon");
export const UnlockIcon = lucide(LockOpen, "UnlockIcon");
/** A clock turning back: a result older than its source. */
export const StaleIcon = lucide(History, "StaleIcon");
export const PlusIcon = lucide(Plus, "PlusIcon");
/** Four corners: fit the board to the view. */
export const FitIcon = lucide(Maximize, "FitIcon");
export const OpenIcon = lucide(Maximize2, "OpenIcon");
export const HandIcon = lucide(Hand, "HandIcon");
export const CursorIcon = lucide(MousePointer2, "CursorIcon");
export const MapIcon = lucide(MapGlyph, "MapIcon");
export const UndoIcon = lucide(Undo2, "UndoIcon");
export const RedoIcon = lucide(Redo2, "RedoIcon");
export const SearchIcon = lucide(Search, "SearchIcon");
/** The password is hidden; pressing reveals it. */
export const EyeIcon = lucide(Eye, "EyeIcon");
/** The password is shown; pressing hides it. */
export const EyeOffIcon = lucide(EyeOff, "EyeOffIcon");
export const KeyboardIcon = lucide(Keyboard, "KeyboardIcon");
export const CopyIcon = lucide(Copy, "CopyIcon");
export const TrashIcon = lucide(Trash, "TrashIcon");
export const CollapseIcon = lucide(ChevronUp, "CollapseIcon");
export const ExpandIcon = lucide(ChevronDown, "ExpandIcon");
/** Three dots in a row: the crumbs a trail holds back (ORV-229). */
export const EllipsisIcon = lucide(Ellipsis, "EllipsisIcon");

// File upload (ORV-227): the picker button.
export const UploadIcon = lucide(Upload, "UploadIcon");

// Task bar (ORV-100)
export const QueuedIcon = lucide(Clock, "QueuedIcon");
export const RunningIcon = lucide(Activity, "RunningIcon");
/** A list of to-dos: the jobs panel with nothing in it, as the tile of its empty form (ORV-223). QueuedIcon marks one state, so it would say a job waits. */
export const JobsIcon = lucide(ListTodo, "JobsIcon");
export const RetryIcon = lucide(RotateCcw, "RetryIcon");
export const JumpIcon = lucide(LocateFixed, "JumpIcon");

// Board chat (ORV-105 slice C): the button that opens the node picker.
export const MentionIcon = lucide(AtSign, "MentionIcon");
export const SendIcon = lucide(ArrowUp, "SendIcon");
export const StopIcon = lucide(Square, "StopIcon");
export const ChatIcon = lucide(MessageSquare, "ChatIcon");

/* Node kinds: the icon in a node's top row (ORV-57). */
export const InputBlockIcon = lucide(TextCursorInput, "InputBlockIcon");
export const KnowledgeIcon = lucide(Book, "KnowledgeIcon");
export const ArtifactIcon = lucide(Shapes, "ArtifactIcon");
export const ReferenceIcon = lucide(Link, "ReferenceIcon");
export const DirectionIcon = lucide(Compass, "DirectionIcon");
export const NoteIcon = lucide(StickyNote, "NoteIcon");
export const GroupIcon = lucide(Group, "GroupIcon");
/** A person: the last step of an Avatar when there is no picture and no initials (ORV-224). */
export const PersonIcon = lucide(UserRound, "PersonIcon");

/* Run steps: what the engine is doing in each step of a running node (ORV-57). */
export const ReadStepIcon = lucide(BookOpen, "ReadStepIcon");
export const DraftStepIcon = lucide(PenLine, "DraftStepIcon");
export const CompareStepIcon = lucide(Scale, "CompareStepIcon");
export const GenerateStepIcon = lucide(Sparkles, "GenerateStepIcon");
export const ReviewStepIcon = lucide(Eye, "ReviewStepIcon");

// Side panels (E4-4): the reopen control of a collapsed panel, pointing into the board.
export const PanelStartOpenIcon = lucide(PanelLeftOpen, "PanelStartOpenIcon");
export const PanelEndOpenIcon = lucide(PanelRightOpen, "PanelEndOpenIcon");
/** Three bars: the button of a narrow Top navigation that opens its drawer (ORV-252, `nav-narrow-1`). */
export const MenuIcon = lucide(Menu, "MenuIcon");

// Fill states of a block node (ORV-44 part 2): a mark beside the word, never colour alone.
export const FillEmptyIcon = lucide(CircleDashed, "FillEmptyIcon");
export const FillPartialIcon = lucide(CircleDotDashed, "FillPartialIcon");
export const FillSummarizedIcon = lucide(CircleCheck, "FillSummarizedIcon");
export const FillUnlinkedIcon = lucide(Unlink, "FillUnlinkedIcon");

// The kinds of a framed node and who made its content (ORV-380).
export const FlagIcon = lucide(Flag, "FlagIcon");
export const GemIcon = lucide(Gem, "GemIcon");
export const UsersIcon = lucide(Users, "UsersIcon");
export const TargetIcon = lucide(Target, "TargetIcon");
export const SmileIcon = lucide(Smile, "SmileIcon");
export const NetworkIcon = lucide(Network, "NetworkIcon");
export const LightbulbIcon = lucide(Lightbulb, "LightbulbIcon");
export const TagIcon = lucide(Tag, "TagIcon");
export const DropletIcon = lucide(Droplet, "DropletIcon");
export const TypeIcon = lucide(Type, "TypeIcon");
export const HexagonIcon = lucide(Hexagon, "HexagonIcon");
export const QuoteIcon = lucide(Quote, "QuoteIcon");
export const GridIcon = lucide(LayoutGrid, "GridIcon");
export const DevicesIcon = lucide(MonitorSmartphone, "DevicesIcon");
export const RulerIcon = lucide(Ruler, "RulerIcon");

/* The canvas screen (ORV-379): the theme button, the list of steps, the Brand Book. */
export const LightModeIcon = lucide(Sun, "LightModeIcon");
export const DarkModeIcon = lucide(Moon, "DarkModeIcon");
export const StepsIcon = lucide(ListTodo, "StepsIcon");
export const BrandBookIcon = lucide(BookOpen, "BrandBookIcon");
