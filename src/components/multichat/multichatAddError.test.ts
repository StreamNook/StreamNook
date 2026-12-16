import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const src = readFileSync(`${process.cwd()}/src/components/multichat/MultiChatWindow.tsx`, 'utf8');

describe('MultiChat add box with a channel that does not exist', () => {
  it('says it once, in the box, instead of also toasting over the window buttons', () => {
    expect(src).toMatch(/if \(!showAddRef\.current\) useAppStore\.getState\(\)\.addToast\(msg, 'error'\);/);
  });

  it('stops offering to add the name it just refused, until the text changes', () => {
    expect(src).toMatch(/const showArbitraryAdd = !error && /);
    expect(src).toMatch(/setAddInput\(value\);\s+setAddError\(null\);/);
  });
});
