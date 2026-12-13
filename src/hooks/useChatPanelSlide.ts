// Chat opening and closing. The space changes hands in one layout step, so the video or
// the MultiNook tiles are laid out once; the panel and a single stream's picture then
// travel as transforms, which the compositor draws without the page.
import { useLayoutEffect, useRef, type RefObject } from 'react';
import { motionMode } from '../components/chat/listeningBars';

export const CHAT_SLIDE_MS = 260;
const TIMING = { duration: CHAT_SLIDE_MS, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };

export type ChatEdge = 'left' | 'right' | 'bottom';
interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where the panel starts its slide: an opening panel comes from just outside its edge, and a
 *  closing one starts where it stood, its space already gone. */
export function slideFrom(edge: ChatEdge, opening: boolean, size: number): string {
  const outward = edge === 'left' ? -size : size;
  const px = opening ? outward : -outward;
  return edge === 'bottom' ? `translateY(${px}px)` : `translateX(${px}px)`;
}

/** The picture inside a letterboxed video's box. */
export function pictureBox(box: Box, videoWidth: number, videoHeight: number): Box {
  const scale = Math.min(box.width / videoWidth, box.height / videoHeight);
  const width = videoWidth * scale;
  const height = videoHeight * scale;
  return { x: box.x + (box.width - width) / 2, y: box.y + (box.height - height) / 2, width, height };
}

/** The transform that draws a centered picture at `now` where it stood at `was`. */
export function glideFrom(was: Box, now: Box): string {
  const dx = was.x + was.width / 2 - (now.x + now.width / 2);
  const dy = was.y + was.height / 2 - (now.y + now.height / 2);
  return `translate(${dx}px, ${dy}px) scale(${was.width / now.width})`;
}

export function useChatPanelSlide(
  hostRef: RefObject<HTMLElement | null>,
  {
    open,
    edge,
    instant = false,
    glideVideo,
  }: {
    open: boolean;
    edge: ChatEdge;
    instant?: boolean;
    /** A single stream's picture glides with the panel; MultiNook's tiles glide themselves. */
    glideVideo: boolean;
  },
): void {
  const wasOpen = useRef(false);
  const latest = useRef({ edge, instant, glideVideo });
  useLayoutEffect(() => {
    latest.current = { edge, instant, glideVideo };
  });
  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host || wasOpen.current === open) return;
    wasOpen.current = open;
    const { edge: from, instant: skip, glideVideo: glide } = latest.current;
    const size = Array.from(host.children as HTMLCollectionOf<HTMLElement>).reduce(
      (sum, el) => sum + (from === 'bottom' ? el.offsetHeight : el.offsetWidth),
      0,
    );
    const rest = () => {
      host.style.overflow = 'hidden';
      host.style.zIndex = '';
      host.style.visibility = open ? '' : 'hidden';
    };
    if (skip || !size || motionMode() !== 'full' || typeof host.animate !== 'function') {
      rest();
      return;
    }
    const running: Animation[] = [];
    const video = glide ? host.closest('[data-sn-stream-container]')?.querySelector('video') : null;
    if (video?.videoWidth) {
      const axis = from === 'bottom' ? 'height' : 'width';
      const settled = host.style[axis];
      const now = pictureBox(video.getBoundingClientRect(), video.videoWidth, video.videoHeight);
      host.style[axis] = open ? '0px' : `${size}px`;
      const was = pictureBox(video.getBoundingClientRect(), video.videoWidth, video.videoHeight);
      host.style[axis] = settled;
      if (now.width > 0 && was.width > 0) {
        running.push(video.animate([{ transform: glideFrom(was, now) }, { transform: 'none' }], TIMING));
      }
    }
    host.style.visibility = '';
    host.style.overflow = 'visible';
    host.style.zIndex = '30';
    const slide = host.animate([{ transform: slideFrom(from, open, size) }, { transform: 'none' }], TIMING);
    slide.onfinish = rest;
    running.push(slide);
    return () => {
      slide.onfinish = null;
      for (const a of running) a.cancel();
      rest();
    };
  }, [hostRef, open]);
}
