// The words (and marks) the automations page uses for roles, events, triggers
// and actions, shared by the list, the editor and Try it.
import {
  AlarmClock,
  AtSign,
  Award,
  Bell,
  ChartBar,
  Clock,
  Eraser,
  Gift,
  Hand,
  Highlighter,
  Hourglass,
  LogIn,
  LogOut,
  Mail,
  Megaphone,
  MessageSquare,
  MessageSquarePlus,
  MessageSquareText,
  NotebookPen,
  Pin,
  Radio,
  Reply,
  ShieldBan,
  Sparkles,
  Terminal,
  Timer,
  Trophy,
  UserPlus,
  Volume2,
  type LucideIcon,
} from 'lucide-react';
import type {
  AutomationAction,
  AutomationEventKind,
  AutomationPlatform,
  AutomationSenderRole,
  AutomationTrigger,
} from '../../../types';

export const TRIGGER_ICONS: Record<AutomationTrigger['kind'], LucideIcon> = {
  mention: AtSign,
  message: MessageSquareText,
  first_message: MessageSquarePlus,
  channel_event: Gift,
  badge_drop: Award,
  follow: UserPlus,
  reward_redeemed: Sparkles,
  poll_started: ChartBar,
  prediction_started: Trophy,
  live_change: Radio,
  whisper: Mail,
  timer: Timer,
  clock: AlarmClock,
  uptime: Hourglass,
  delay: Clock,
};

export const ACTION_ICONS: Record<AutomationAction['kind'], LucideIcon> = {
  reply: Reply,
  send: MessageSquare,
  whisper: Mail,
  announce: Megaphone,
  command: Terminal,
  shoutout: Hand,
  pin: Pin,
  timeout: ShieldBan,
  delete: Eraser,
  notify: Bell,
  speak: Volume2,
  highlight: Highlighter,
  log: NotebookPen,
  wait: Hourglass,
  join_chat: LogIn,
  leave_chat: LogOut,
};

export type ActionMenuSection = 'chat' | 'moderate' | 'you' | 'more';

/** Where each step sits in the Add a step menu, and the catalog key of the line under its name. */
export const ACTION_MENU: Record<AutomationAction['kind'], { section: ActionMenuSection; helpKey: string }> = {
  reply: { section: 'chat', helpKey: 'labels-help-reply' },
  send: { section: 'chat', helpKey: 'labels-help-send' },
  whisper: { section: 'chat', helpKey: 'labels-help-whisper' },
  announce: { section: 'chat', helpKey: 'labels-help-announce' },
  command: { section: 'chat', helpKey: 'labels-help-command' },
  shoutout: { section: 'chat', helpKey: 'labels-help-shoutout' },
  pin: { section: 'moderate', helpKey: 'labels-help-pin' },
  timeout: { section: 'moderate', helpKey: 'labels-help-timeout' },
  delete: { section: 'moderate', helpKey: 'labels-help-delete' },
  notify: { section: 'you', helpKey: 'labels-help-notify' },
  speak: { section: 'you', helpKey: 'labels-help-speak' },
  highlight: { section: 'you', helpKey: 'labels-help-highlight' },
  log: { section: 'you', helpKey: 'labels-help-log' },
  wait: { section: 'more', helpKey: 'labels-help-wait' },
  join_chat: { section: 'more', helpKey: 'labels-help-join-chat' },
  leave_chat: { section: 'more', helpKey: 'labels-help-leave-chat' },
};

export const ACTION_MENU_SECTIONS: ActionMenuSection[] = ['chat', 'moderate', 'you', 'more'];

export const ACTION_SECTION_KEYS: Record<ActionMenuSection, string> = {
  chat: 'labels-section-in-chat',
  moderate: 'labels-section-moderate',
  you: 'labels-section-just-for-you',
  more: 'common-more',
};

export const ROLE_ITEMS: { id: AutomationSenderRole; labelKey: string }[] = [
  { id: 'broadcaster', labelKey: 'labels-role-broadcaster' },
  { id: 'moderator', labelKey: 'labels-role-moderator' },
  { id: 'vip', labelKey: 'labels-role-vip' },
  { id: 'subscriber', labelKey: 'labels-role-subscriber' },
  { id: 'viewer', labelKey: 'labels-role-viewer' },
];

export const EVENT_ITEMS: { id: AutomationEventKind; labelKey: string }[] = [
  { id: 'sub', labelKey: 'labels-event-sub' },
  { id: 'resub', labelKey: 'labels-event-resub' },
  { id: 'gift', labelKey: 'labels-event-gift' },
  { id: 'gift_bomb', labelKey: 'labels-event-gift-bomb' },
  { id: 'raid', labelKey: 'labels-event-raid' },
  { id: 'cheer', labelKey: 'labels-event-cheer' },
  { id: 'announcement', labelKey: 'labels-event-announcement' },
  { id: 'super_chat', labelKey: 'labels-event-super-chat' },
  { id: 'super_sticker', labelKey: 'labels-event-super-sticker' },
  { id: 'membership', labelKey: 'labels-event-membership' },
  { id: 'member_gift', labelKey: 'labels-event-member-gift' },
  { id: 'tiktok_gift', labelKey: 'labels-event-tiktok-gift' },
  { id: 'tiktok_follow', labelKey: 'labels-event-tiktok-follow' },
  { id: 'tiktok_share', labelKey: 'labels-event-tiktok-share' },
];

/** The platforms, in the order the editor shows them (a plain switch beside the platform's own logo). */
export const PLATFORM_ITEMS: { id: AutomationPlatform; label: string }[] = [
  { id: 'twitch', label: 'Twitch' },
  { id: 'kick', label: 'Kick' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'tiktok', label: 'TikTok' },
];

export const ACTION_NAME_KEYS: Record<AutomationAction['kind'], string> = {
  reply: 'labels-action-name-reply',
  send: 'labels-action-name-send',
  notify: 'labels-action-name-notify',
  speak: 'labels-action-name-speak',
  highlight: 'labels-action-name-highlight',
  command: 'labels-action-name-command',
  whisper: 'labels-action-name-whisper',
  timeout: 'labels-action-name-timeout',
  delete: 'labels-action-name-delete',
  pin: 'labels-action-name-pin',
  announce: 'labels-action-name-announce',
  shoutout: 'labels-action-name-shoutout',
  join_chat: 'labels-action-name-join-chat',
  leave_chat: 'labels-action-name-leave-chat',
  wait: 'labels-action-name-wait',
  log: 'labels-action-name-log',
};

/** The catalog key of an action's word before its text in a preview or a Try it result. */
export const ACTION_WORD_KEYS: Record<AutomationAction['kind'], string> = {
  reply: 'labels-action-word-reply',
  send: 'labels-action-word-send',
  notify: 'labels-action-word-notify',
  speak: 'labels-action-word-speak',
  highlight: 'labels-action-word-highlight',
  command: 'labels-action-word-command',
  whisper: 'labels-action-word-whisper',
  timeout: 'labels-action-word-timeout',
  delete: 'labels-action-word-delete',
  pin: 'labels-action-word-pin',
  announce: 'labels-action-word-announce',
  shoutout: 'labels-action-word-shoutout',
  join_chat: 'labels-action-word-join',
  leave_chat: 'labels-action-word-leave',
  wait: 'labels-action-word-wait',
  log: 'labels-action-word-log',
};

export const P2_TRIGGERS: { value: 'whisper' | 'timer' | 'clock' | 'uptime' | 'delay'; labelKey: string }[] = [
  { value: 'whisper', labelKey: 'labels-trigger-whisper' },
  { value: 'timer', labelKey: 'labels-trigger-timer' },
  { value: 'clock', labelKey: 'labels-trigger-clock' },
  { value: 'uptime', labelKey: 'labels-trigger-uptime' },
  { value: 'delay', labelKey: 'labels-trigger-delay' },
];

export const ANNOUNCE_COLORS: { value: 'primary' | 'blue' | 'green' | 'orange' | 'purple'; labelKey: string }[] = [
  { value: 'primary', labelKey: 'common-default' },
  { value: 'blue', labelKey: 'labels-color-blue' },
  { value: 'green', labelKey: 'labels-color-green' },
  { value: 'orange', labelKey: 'labels-color-orange' },
  { value: 'purple', labelKey: 'labels-color-purple' },
];
