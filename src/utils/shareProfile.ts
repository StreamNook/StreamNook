import { Logger } from './logger';
// Profile card capture/share pipeline: grabs real screen pixels through Tauri commands
// (not a DOM re-render), so backdrop-filter, 7TV paints and custom fonts survive 1:1.
// Static cards become a PNG; animated cards an animated WebP (no 256-color banding),
// with a GIF fallback if the native encoder fails.

export type CaptureMime = 'image/png' | 'image/gif' | 'image/webp';

/** 'auto' (default) picks PNG or WebP from detectAnimatedPaint; 'static' forces PNG; 'animated' forces WebP. */
export type CaptureMode = 'auto' | 'static' | 'animated';

export interface CaptureProfileOptions {
  mode?: CaptureMode;
}

export interface CaptureResult {
  blob: Blob;
  mime: CaptureMime;
  filename: string;
  frameCount: number;
}

const GIF_FRAME_COUNT = 24;
const GIF_DEFAULT_DURATION_MS = 2000;
const GIF_MAX_DURATION_MS = 3000;
// Target playback rate. Frontend computes target_frame_count =
// WEBP_TARGET_FPS * durationMs / 1000 and passes that as the ceiling. Rust
// captures as fast as xcap actually allows up to that ceiling; if xcap
// can sustain the rate the WebP plays at 60fps, otherwise it plays at
// whatever rate xcap can hit (still at correct source speed, just with
// fewer unique frames). xcap 0.0.14 has no region-capture API so each
// frame reads the full monitor framebuffer — that's the hard ceiling on
// high-res displays, and the path past it is WebView2 CapturePreview.
const WEBP_TARGET_FPS = 60;
// 8s ceiling covers nearly all 7TV paints and tier animations. Beyond 8s
// gets into pathological-CSS territory; the Rust side stream-encodes so
// memory cost scales with frame size, not duration.
const WEBP_MAX_DURATION_MS = 8000;

// 7TV emotes are commonly animated WebP served from cdn.7tv.app without a file extension,
// so the CDN host itself counts as a signal. A false positive only costs a bigger WebP of
// identical frames; a false negative freezes an animated card on one arbitrary frame.
export function detectAnimatedPaint(element: HTMLElement): boolean {
  const ANIMATED_URL_RE = /\.(gif|webp|apng)\b|cdn\.7tv\.app|static-cdn\.jtvnw\.net.*\/(?:animated|gif)/i;

  const all: Element[] = [element, ...Array.from(element.querySelectorAll<HTMLElement>('*'))];
  for (const el of all) {
    const cs = getComputedStyle(el);

    const name = cs.animationName;
    if (name && name !== 'none' && name !== 'normal') return true;

    const bg = cs.backgroundImage;
    if (bg && bg !== 'none' && ANIMATED_URL_RE.test(bg)) return true;
  }

  const imgs = element.querySelectorAll('img');
  for (const img of Array.from(imgs)) {
    const src = (img as HTMLImageElement).currentSrc || (img as HTMLImageElement).src || '';
    if (src && ANIMATED_URL_RE.test(src)) return true;
  }

  return false;
}

export function estimateCaptureDurationMs(element: HTMLElement): number {
  return Math.round(Math.min(getAnimationDurationMs(element), WEBP_MAX_DURATION_MS));
}

/** Freezes CSS animations so a static capture does not land on a torn mid-commit frame.
 *  Animated WebP backgrounds keep playing, but any single frame of one is a valid still. */
export function pauseCardAnimations(element: HTMLElement): () => void {
  const all: HTMLElement[] = [
    element,
    ...Array.from(element.querySelectorAll<HTMLElement>('*')),
  ];
  const restore: Array<() => void> = [];

  for (const el of all) {
    const cs = getComputedStyle(el);
    if (cs.animationName && cs.animationName !== 'none' && cs.animationName !== 'normal') {
      const original = el.style.animationPlayState;
      el.style.animationPlayState = 'paused';
      restore.push(() => {
        el.style.animationPlayState = original;
      });
    }
  }

  return () => {
    for (const fn of restore) fn();
  };
}

function getAnimationDurationMs(element: HTMLElement): number {
  const all: Element[] = [element, ...Array.from(element.querySelectorAll<HTMLElement>('*'))];
  let maxMs = 0;
  for (const el of all) {
    const dur = getComputedStyle(el).animationDuration;
    if (!dur) continue;
    for (const raw of dur.split(',')) {
      const t = raw.trim();
      let v = 0;
      if (t.endsWith('ms')) v = parseFloat(t);
      else if (t.endsWith('s')) v = parseFloat(t) * 1000;
      if (!Number.isNaN(v) && v > maxMs) maxMs = v;
    }
  }
  return maxMs || GIF_DEFAULT_DURATION_MS;
}

interface ScreenRect {
  /** Screen-physical (desktop-global) coords: innerPosition + rect * DPR. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Border radius in physical pixels; 0 means square corners. */
  radiusPx: number;
}

async function computeScreenRect(element: HTMLElement): Promise<ScreenRect> {
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  const win = getCurrentWindow();
  // innerPosition (NOT outerPosition). On Windows 10/11, top-level windows
  // — even with decorations: false — carry an invisible "extended frame"
  // margin that DWM reserves for drop shadows. innerPosition gives the
  // client-area top-left, which is what the WebView's CSS viewport (0,0)
  // maps to in screen-physical coords. outerPosition shifts up-and-left
  // by ~7-8 physical px and slices the right/bottom edges off the crop.
  const [winPos, scale] = await Promise.all([win.innerPosition(), win.scaleFactor()]);
  const rect = element.getBoundingClientRect();

  const xPhys = Math.floor(winPos.x + rect.left * scale);
  const yPhys = Math.floor(winPos.y + rect.top * scale);
  const rPhys = Math.ceil(winPos.x + rect.right * scale);
  const bPhys = Math.ceil(winPos.y + rect.bottom * scale);

  // CSS border-radius -> physical pixels for the alpha mask. parseFloat
  // takes the first value of the shorthand ("12px" or "12px 12px ...").
  // The Profile card uses uniform rounded-xl so the first value suffices.
  const radiusCss = parseFloat(getComputedStyle(element).borderRadius) || 0;
  const radiusPx = Math.round(radiusCss * scale);

  return {
    x: xPhys,
    y: yPhys,
    width: Math.max(1, rPhys - xPhys),
    height: Math.max(1, bPhys - yPhys),
    radiusPx,
  };
}

async function captureBytes(rect: ScreenRect): Promise<ArrayBuffer> {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<ArrayBuffer>('capture_screen_region', {
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
  });
}

// imageSmoothing is off because the draw is 1:1 and smoothing would soften the captured pixels.
async function pngBytesToImageData(pngBytes: ArrayBuffer): Promise<ImageData> {
  const img = await createImageBitmap(new Blob([pngBytes], { type: 'image/png' }));
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to acquire 2D context');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0);
  img.close();
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

export async function captureProfileCard(
  element: HTMLElement,
  options: CaptureProfileOptions = {},
): Promise<CaptureResult> {
  const mode = options.mode ?? 'auto';
  const animated =
    mode === 'animated' ? true : mode === 'static' ? false : detectAnimatedPaint(element);
  const rect = await computeScreenRect(element);
  const base = 'streamnook-profile';

  if (!animated) {
    const bytes = await captureBytes(rect);
    const blob =
      rect.radiusPx > 0
        ? await maskRoundedCornersOnPng(bytes, rect.radiusPx)
        : new Blob([bytes], { type: 'image/png' });
    return { blob, mime: 'image/png', filename: `${base}.png`, frameCount: 1 };
  }

  try {
    const blob = await captureWebP(element, rect);
    return {
      blob,
      mime: 'image/webp',
      filename: `${base}.webp`,
      // Reported as the *target* frame count derived from WEBP_TARGET_FPS.
      // Rust captures as fast as xcap allows up to this ceiling and the
      // actual count may be lower if monitor capture latency is the
      // bottleneck — we don't get the achieved count back here.
      frameCount: Math.max(
        2,
        Math.ceil(
          (Math.min(getAnimationDurationMs(element), WEBP_MAX_DURATION_MS) *
            WEBP_TARGET_FPS) /
            1000,
        ),
      ),
    };
  } catch (e) {
    Logger.warn('[shareProfile] WebP capture failed, falling back to GIF:', e);
    const blob = await captureGIF(element, rect);
    return {
      blob,
      mime: 'image/gif',
      filename: `${base}.gif`,
      frameCount: GIF_FRAME_COUNT,
    };
  }
}

// durationMs is the source animation's CSS cycle length (capped at
// WEBP_MAX_DURATION_MS). The WebP loop length is exactly durationMs, so
// frame N-1 at ts = (N-1)/N * durationMs holds for durationMs/N before the
// WebP wraps back to frame 0 — the source has just completed its own
// cycle at the same moment, so the wrap is seamless.
async function captureWebP(element: HTMLElement, rect: ScreenRect): Promise<Blob> {
  const { invoke } = await import('@tauri-apps/api/core');

  const durationMs = Math.round(
    Math.min(getAnimationDurationMs(element), WEBP_MAX_DURATION_MS),
  );
  const targetFrameCount = Math.max(
    2,
    Math.ceil((durationMs * WEBP_TARGET_FPS) / 1000),
  );

  const bytes = await invoke<ArrayBuffer>('capture_animated_webp', {
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
    radiusPx: rect.radiusPx,
    targetFrameCount,
    durationMs,
  });
  return new Blob([bytes], { type: 'image/webp' });
}

// Canvas roundRect needs WebView2 99+.
async function maskRoundedCornersOnPng(
  pngBytes: ArrayBuffer,
  radiusPx: number,
): Promise<Blob> {
  const img = await createImageBitmap(new Blob([pngBytes], { type: 'image/png' }));
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to acquire 2D context');

  ctx.beginPath();
  ctx.roundRect(0, 0, canvas.width, canvas.height, radiusPx);
  ctx.clip();
  ctx.drawImage(img, 0, 0);
  img.close();

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('canvas.toBlob returned null'))),
      'image/png',
    );
  });
}

// Centered Bayer offsets break gradient bands across palette entries, so the eye sees faint
// stippling instead of hard color steps.
const BAYER_4X4: ReadonlyArray<ReadonlyArray<number>> = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
const BAYER_DITHER_STRENGTH = 8;

function ditherInPlace(rgba: Uint8ClampedArray, width: number, height: number): void {
  for (let y = 0; y < height; y++) {
    const row = BAYER_4X4[y & 3];
    const yOff = y * width;
    for (let x = 0; x < width; x++) {
      const noise = ((row[x & 3] - 7.5) * BAYER_DITHER_STRENGTH) / 8;
      const i = (yOff + x) * 4;
      const r = rgba[i] + noise;
      const g = rgba[i + 1] + noise;
      const b = rgba[i + 2] + noise;
      rgba[i] = r < 0 ? 0 : r > 255 ? 255 : r;
      rgba[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      rgba[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }
  }
}

async function captureGIF(element: HTMLElement, rect: ScreenRect): Promise<Blob> {
  const { GIFEncoder, quantize, applyPalette } = await import('gifenc');

  const duration = Math.min(getAnimationDurationMs(element), GIF_MAX_DURATION_MS);
  // Frame delay applies both to source-time spacing between captures AND to
  // GIF playback delay between frames, so the recorded and played loop
  // lengths agree.
  const frameDelayMs = Math.max(40, Math.round(duration / GIF_FRAME_COUNT));

  // All frames are held up front so one global palette covers the animation; per-frame
  // palettes pick slightly different colors and flicker between frames.
  const frames: ImageData[] = [];
  for (let i = 0; i < GIF_FRAME_COUNT; i++) {
    const bytes = await captureBytes(rect);
    frames.push(await pngBytesToImageData(bytes));
    if (i < GIF_FRAME_COUNT - 1) await wait(frameDelayMs);
  }
  if (frames.length === 0) throw new Error('No frames captured');

  // Dithering runs before quantize so the palette captures the dithered color set.
  for (const f of frames) {
    ditherInPlace(f.data, f.width, f.height);
  }

  // Every frame is sampled because capture round-trip drift can make a fixed-index sample
  // miss the saturated peaks of a rotating gradient; rgb565 keeps more source colors than
  // the default rgb444 for saturated paints and neon glows.
  const perFrameBytes = frames[0].data.length;
  const sampleData = new Uint8ClampedArray(perFrameBytes * frames.length);
  {
    let offset = 0;
    for (const f of frames) {
      sampleData.set(f.data, offset);
      offset += f.data.length;
    }
  }
  const globalPalette = quantize(sampleData, 256, { format: 'rgb565' });

  const gif = GIFEncoder();
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    const indexed = applyPalette(f.data, globalPalette, 'rgb565');
    gif.writeFrame(indexed, f.width, f.height, {
      palette: i === 0 ? globalPalette : undefined,
      delay: frameDelayMs,
    });
  }
  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export async function copyImageToClipboard(blob: Blob, mime: string): Promise<boolean> {
  try {
    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) return false;
    await navigator.clipboard.write([new ClipboardItem({ [mime]: blob })]);
    return true;
  } catch {
    return false;
  }
}

// An anchor click triggers the WebView2 download flow (system save dialog).
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
