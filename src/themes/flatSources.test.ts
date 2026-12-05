// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { applyGlassBlur, applyGlassStrength, setFlatSource, setPerformanceFlat } from './index';

describe('theme flat sources', () => {
  afterEach(() => {
    setFlatSource('performance', false);
    setFlatSource('nookmas', false);
    applyGlassBlur(true);
    applyGlassStrength(100);
  });

  it('keeps flat active while any source is on and preserves the viewer data-glass slider', () => {
    applyGlassStrength(80);
    const root = document.documentElement;
    expect(root.getAttribute('data-glass')).toBe('on');
    expect(root.getAttribute('data-blur')).not.toBe('off');

    setFlatSource('nookmas', true);
    expect(root.style.getPropertyValue('--glass-strength')).toBe('0');
    expect(root.getAttribute('data-blur')).toBe('off');
    expect(root.getAttribute('data-glass')).toBe('on');

    setPerformanceFlat(true);
    setPerformanceFlat(false);
    expect(root.style.getPropertyValue('--glass-strength')).toBe('0');
    expect(root.getAttribute('data-blur')).toBe('off');

    setFlatSource('nookmas', false);
    expect(root.style.getPropertyValue('--glass-strength')).toBe('0.8');
    expect(root.getAttribute('data-blur')).toBe('on');
    expect(root.getAttribute('data-glass')).toBe('on');

    applyGlassStrength(0);
    expect(root.getAttribute('data-glass')).toBe('off');
    setFlatSource('nookmas', true);
    expect(root.getAttribute('data-glass')).toBe('off');
  });
});
