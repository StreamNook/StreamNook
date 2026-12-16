// Every module-level Tauri window API call the desktop frontend makes must be granted in
// capabilities/desktop.json; a missing grant is silently refused at runtime.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const GATED: Record<string, string> = {
  availableMonitors: 'available-monitors',
  currentMonitor: 'current-monitor',
  primaryMonitor: 'primary-monitor',
  monitorFromPoint: 'monitor-from-point',
  cursorPosition: 'cursor-position',
  getAllWindows: 'get-all-windows',
};

const SRC = resolve(__dirname);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'mobile' ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

function windowApiNames(text: string): string[] {
  const names: string[] = [];
  const blocks = /\{([^}]*)\}\s*=\s*await import\(\s*'@tauri-apps\/api\/window'\s*\)|import\s*\{([^}]*)\}\s*from\s*'@tauri-apps\/api\/window'/g;
  for (let m = blocks.exec(text); m; m = blocks.exec(text)) {
    for (const part of (m[1] ?? m[2]).split(',')) {
      const name = part.trim().split(/\s+as\s+|\s*:\s*/)[0].trim();
      if (name) names.push(name);
    }
  }
  return names;
}

describe('the desktop window API grants', () => {
  const granted: string[] = JSON.parse(readFileSync(resolve(SRC, '../src-tauri/capabilities/desktop.json'), 'utf8')).permissions;
  const used = new Map<string, string>();
  for (const file of sourceFiles(SRC)) {
    for (const name of windowApiNames(readFileSync(file, 'utf8'))) {
      if (GATED[name] && !used.has(name)) used.set(name, file.slice(SRC.length + 1));
    }
  }

  it('reads the gated calls the app makes', () => {
    expect(used.get('availableMonitors')).toMatch(/openProfilePopup\.ts$/);
  });

  it('grants every gated call it makes', () => {
    const missing = [...used].filter(
      ([name]) => !granted.includes(`core:window:allow-${GATED[name]}`) && !granted.includes('core:window:default'),
    );
    expect(missing).toEqual([]);
  });
});
