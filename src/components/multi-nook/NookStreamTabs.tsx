// MultiNook's streams as browser-style tabs in the toolbar, shown once one is docked or
// popped out: lit while on screen, quiet while docked, in one order that never changes
// when a docked stream is brought up.
import { useMemo, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { DragOverlay, useDndContext, useDraggable } from '@dnd-kit/core';
import { ArrowSquareIn, ArrowSquareOut, SquaresFour, Tabs, X } from 'phosphor-react';
import { useShallow } from 'zustand/react/shallow';
import { isGridVisible, usemultiNookStore } from '../../stores/multiNookStore';
import { useContextMenuStore } from '../../stores/contextMenuStore';
import { useTabLive } from '../../hooks/useTabLive';
import { makeKey } from '../../utils/providerKey';
import { liveWord, type LiveSource } from '../../utils/tabLive';
import type { MultiNookSlot } from '../../types';
import { Avatar } from '../chat/ChatDock';
import { ProviderLogo } from '../ProviderLogo';
import { TabScroller } from '../ui/TabScroller';
import { Tooltip } from '../ui/Tooltip';
import { slotSevenTvId } from './slotSevenTvId';
import { slotStream } from './slotStream';

const nameOf = (slot: MultiNookSlot) => slot.channelName || slot.channelLogin;

type Place = 'front' | 'screen' | 'docked' | 'window';

function TabAction({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <Tooltip content={label} delay={200} side="bottom">
      <button type="button" aria-label={label} onClick={onClick} className="nook-tab-action">
        {children}
      </button>
    </Tooltip>
  );
}

/** The streamer's picture blurred into the tab, so a lit tab wears that channel's colors. */
function TabLight({ slot }: { slot: MultiNookSlot }) {
  return (
    <span aria-hidden className="nook-tab-light">
      {slot.profileImageUrl && <span style={{ backgroundImage: `url(${JSON.stringify(slot.profileImageUrl)})` }} />}
    </span>
  );
}

function TabFace({ slot, live, mixed }: { slot: MultiNookSlot; live: boolean; mixed: boolean }) {
  return (
    <>
      <Avatar src={slot.profileImageUrl} name={nameOf(slot)} size={20} live={live} sevenTvId={slotSevenTvId(slot)} />
      {mixed && <ProviderLogo provider={slot.provider ?? 'twitch'} size={11} className="-ml-0.5 flex-shrink-0" />}
      <span className="nook-tab-name">{nameOf(slot)}</span>
    </>
  );
}

function StreamTab({
  slot,
  place,
  hint,
  state,
  mixed,
  dragId,
  canDock,
  onOpen,
}: {
  slot: MultiNookSlot;
  place: Place;
  hint: string;
  state: string | null;
  mixed: boolean;
  dragId: string;
  canDock: boolean;
  onOpen: () => void;
}) {
  const { dockSlot, undockSlot, popInSlot, removeSlot } = usemultiNookStore.getState();
  const docked = place === 'docked';
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: dragId, disabled: !docked });
  const name = nameOf(slot);
  const close = () => void removeSlot(slot.id);
  return (
    <div
      ref={setNodeRef}
      data-tab-key={slot.id}
      data-place={place}
      className={`nook-tab ${isDragging ? 'opacity-40' : ''}`}
      onContextMenu={(e) => useContextMenuStore.getState().openTileMenu(e, slotStream(slot), slot.id)}
      onMouseDown={(e) => {
        if (e.button === 1) e.preventDefault();
      }}
      onAuxClick={(e) => {
        if (e.button === 1) close();
      }}
    >
      <TabLight slot={slot} />
      <Tooltip content={hint} delay={400} side="bottom">
        <button
          type="button"
          aria-label={state ? `${name}, ${state}` : name}
          aria-pressed={place === 'front' || place === 'screen'}
          onClick={onOpen}
          onPointerDown={listeners?.onPointerDown as React.PointerEventHandler | undefined}
          className={`nook-tab-main ${docked ? 'touch-none' : ''}`}
        >
          <TabFace slot={slot} live={state === 'Live'} mixed={mixed} />
          {place === 'window' && <ArrowSquareOut size={12} className="flex-shrink-0" aria-hidden />}
        </button>
      </Tooltip>
      <span className="nook-tab-actions">
        {docked && (
          <TabAction label="Put back on the grid" onClick={() => undockSlot(slot.id)}>
            <SquaresFour size={13} aria-hidden />
          </TabAction>
        )}
        {place === 'window' && (
          <TabAction label="Pop back into the grid" onClick={() => void popInSlot(slot.id)}>
            <ArrowSquareIn size={13} aria-hidden />
          </TabAction>
        )}
        {canDock && (
          <TabAction label="Dock as a tab" onClick={() => dockSlot(slot.id)}>
            <Tabs size={13} aria-hidden />
          </TabAction>
        )}
        <TabAction label="Close stream" onClick={close}>
          <X size={12} weight="bold" aria-hidden />
        </TabAction>
      </span>
    </div>
  );
}

export function NookStreamTabs({
  dockedPrefix,
  landing,
  clearTitleBar,
}: {
  dockedPrefix: string;
  landing: 'none' | 'ready' | 'over';
  clearTitleBar?: boolean;
}) {
  const { slots, maximizedSlotId, swapDockedSlot, toggleFocusSlot, focusPopoutSlot } = usemultiNookStore(
    useShallow((s) => ({
      slots: s.slots,
      maximizedSlotId: s.maximizedSlotId,
      swapDockedSlot: s.swapDockedSlot,
      toggleFocusSlot: s.toggleFocusSlot,
      focusPopoutSlot: s.focusPopoutSlot,
    })),
  );
  const { active } = useDndContext();
  const tabbed = slots.some((s) => s.isMinimized || s.poppedOut);
  const sources = useMemo<LiveSource[]>(
    () =>
      tabbed
        ? slots.map((s) => ({
            channel: s.channelLogin,
            channelName: s.channelName,
            provider: s.provider ?? 'twitch',
            channelId: s.channelId ?? null,
          }))
        : [],
    [slots, tabbed],
  );
  const live = useTabLive('multinook-streams', sources);
  if (!tabbed && landing === 'none') return null;

  const onScreen = slots.filter(isGridVisible);
  const front =
    onScreen.find((s) => s.id === maximizedSlotId) ?? onScreen.find((s) => s.isFocused) ?? (onScreen.length === 1 ? onScreen[0] : undefined);
  const leaving = onScreen.find((s) => s.isFocused) ?? onScreen[0];
  const mixed = new Set(slots.map((s) => s.provider ?? 'twitch')).size > 1;
  const stateOf = (slot: MultiNookSlot) => liveWord(live.byKey.get(makeKey(slot.provider ?? 'twitch', slot.channelLogin)));
  const held = slots.find((s) => `${dockedPrefix}${s.id}` === active?.id);

  const tabFor = (slot: MultiNookSlot) => {
    const place: Place = slot.poppedOut ? 'window' : slot.isMinimized ? 'docked' : slot.id === front?.id ? 'front' : 'screen';
    const name = nameOf(slot);
    const hints: Record<Place, string> = {
      front: `${name} is on screen`,
      screen: `Focus ${name}`,
      docked: leaving
        ? `Show ${name} in place of ${nameOf(leaving)}, or drag it onto the grid to add it`
        : `Show ${name}`,
      window: `Focus ${name}'s window`,
    };
    const open: Record<Place, () => void> = {
      front: () => {},
      screen: () => toggleFocusSlot(slot.id),
      docked: () => swapDockedSlot(slot.id),
      window: () => void focusPopoutSlot(slot.id),
    };
    return (
      <StreamTab
        key={slot.id}
        slot={slot}
        place={place}
        hint={hints[place]}
        state={stateOf(slot)}
        mixed={mixed}
        dragId={`${dockedPrefix}${slot.id}`}
        canDock={(place === 'front' || place === 'screen') && onScreen.length > 1}
        onOpen={open[place]}
      />
    );
  };

  return (
    <>
      <div role="group" aria-label="MultiNook streams" data-tuck-slide={clearTitleBar ? '' : undefined} className="chrome-glaze nook-tabs pointer-events-auto">
        <TabScroller activeKey={tabbed ? (front?.id ?? null) : null} count={slots.length}>
          <div className="flex min-w-0 flex-1 items-center gap-0.5">
            {tabbed && slots.map(tabFor)}
            {landing !== 'none' && (
              <span data-tab-landing className={`nook-tab nook-tab--landing ${landing === 'over' ? 'is-over' : ''}`}>
                <Tabs size={14} aria-hidden className="flex-shrink-0" />
                <span className="nook-tab-name">{landing === 'over' ? 'Release to dock' : 'Dock as a tab'}</span>
              </span>
            )}
          </div>
        </TabScroller>
      </div>
      {createPortal(
        <DragOverlay zIndex={9999} dropAnimation={null}>
          {held && (
            <div className="chrome-glaze nook-tabs nook-tabs--held">
              <div className="nook-tab" data-place="front">
                <TabLight slot={held} />
                <span className="nook-tab-main">
                  <TabFace slot={held} live={stateOf(held) === 'Live'} mixed={mixed} />
                </span>
              </div>
            </div>
          )}
        </DragOverlay>,
        document.body,
      )}
    </>
  );
}
