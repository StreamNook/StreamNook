// The widget dock beside the picture on large windows (services/watch_dock.rs), as the
// phones ask for it: `watch_dock_layout` lays the docked widgets out, `watch_dock_edit`
// applies one change to the saved list. The iPhone draws it first; Android large screens
// read the same answer (the shared case file pins both).

import type { DockWidget } from '../types';

export type DockSize = 'small' | 'medium' | 'large';

export interface LiveCard {
  kind: 'prediction' | 'poll';
  id: string;
  /** `open`, `waiting` (closed, waiting for its result) or `result`. */
  phase: string;
  hidden: boolean;
}

/** `DockRequest` in services/watch_dock.rs. */
export interface DockRequest {
  widgets: DockWidget[] | null;
  width: number;
  height: number;
  /** `grid`, `strip` or `pills`. */
  form: string;
  idle: string[];
  editing: boolean;
  live: LiveCard[];
  /** `dock` or `chat`. */
  live_cards: string;
  order: string | null;
  /** Each kind's measured natural height at the size it last drew. */
  heights: Record<string, number>;
  /** The account's role in the watched channel (`stream_manager_role`); absent is a viewer. */
  role?: string | null;
  /** Role-gated kinds allowed only after this visit's first layout (drawn only in unused room). */
  late?: string[];
}

export interface DockRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DockCell {
  kind: string;
  size: DockSize;
  resized?: boolean;
  idle?: boolean;
  rect: DockRect;
}

export interface GalleryItem {
  kind: string;
  name: string;
  line: string;
  sizes: DockSize[];
  size: DockSize;
}

export interface LiveSlot {
  kind: string;
  id: string;
  /** Drawn as one pill row (waiting for its result, or hidden until it). */
  pill: boolean;
  rect: DockRect;
}

/** `DockLayout` in services/watch_dock.rs. */
export interface DockLayout {
  widgets: DockWidget[];
  cells: DockCell[];
  folded: string[];
  more?: DockRect;
  free?: DockRect;
  live?: LiveSlot;
  pills: string[];
  pills_rect?: DockRect;
  live_in_chat?: boolean;
  withheld?: boolean;
  /** What the dock draws this pass, which the chat side leaves out. */
  owns: string[];
  content_width: number;
  gallery: GalleryItem[];
}

/** `DockEdit` in services/watch_dock.rs. */
export type DockEdit =
  /** Just before the kind `before` names; the end when null or not docked. */
  | { op: 'add'; kind: string; before: string | null }
  | { op: 'remove'; kind: string }
  | { op: 'resize'; kind: string; size: DockSize | null }
  /** By neighbor, never by position (the drawn list can be shorter than the saved one). */
  | { op: 'move'; kind: string; before: string | null }
  | { op: 'reset' };
