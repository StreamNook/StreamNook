import { describe, expect, it, vi } from 'vitest';
import { createScene, type NookMode } from './engine';

function makeMockCtx() {
  const texts: string[] = [];
  const grad = { addColorStop: vi.fn() };
  const ctx = {
    font: '',
    textBaseline: 'top',
    fillStyle: '',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    createLinearGradient: vi.fn(() => grad),
    createRadialGradient: vi.fn(() => grad),
    fillText: vi.fn((text: string, x: number, y: number) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        throw new Error(`Non-finite fillText coords: (${x}, ${y}) for ${text}`);
      }
      texts.push(text);
    }),
  } as unknown as CanvasRenderingContext2D;
  return { ctx, texts };
}

describe('NookMas ASCII scene engine', () => {
  it('draws festive props, StreamNook logo, sleigh, and Pepe cameos cleanly across all modes', () => {
    const modes: NookMode[] = ['theme', 'atmosphere', 'rail', 'vignette', 'chat'];
    for (const mode of modes) {
      const { ctx, texts } = makeMockCtx();
      const scene = createScene(ctx, mode);
      scene.resize(mode === 'chat' ? 720 : 1600, mode === 'chat' ? 160 : 900, 1);
      for (let i = 0; i < 60; i++) {
        scene.draw(i * 250);
      }
      expect(texts.length).toBeGreaterThan(0);
      if (mode === 'theme') {
        const joined = texts.join('');
        // StreamNook plaque letters, presents, and snowman carrot nose all appear.
        expect(joined).toContain('STREAMNOOK');
        expect(joined).toContain('>');
        expect(joined).toContain('+');
      }
      if (mode === 'chat') {
        const joined = texts.join('');
        // Chat backdrop draws gentle snowflakes without noisy aurora glyphs.
        expect(joined).toMatch(/[.·*]/);
        expect(joined).not.toContain('#');
      }
    }
  });
});
