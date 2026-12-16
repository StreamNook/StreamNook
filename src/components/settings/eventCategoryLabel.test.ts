import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { t } from '../../i18n';
import type { ProviderId } from '../../types/providers';
import { EVENT_CATEGORIES, PROVIDER_CATEGORY_LABELS, PROVIDER_EVENT_CATEGORIES, type EventCategory } from '../overlay/overlayConfig';
import { EVENT_CATEGORY_KEYS, PROVIDER_CATEGORY_KEYS, eventCategoryLabel } from './eventCategoryLabel';

const LOCALES = ['en-US', 'fr', 'es', 'de', 'pt-BR', 'ja'];
const ftl = (locale: string) =>
  readFileSync(resolve(__dirname, `../../../src-tauri/crates/sn-i18n/locales/${locale}.ftl`), 'utf8').replace(/\r\n/g, '\n');
const hasKey = (source: string, key: string) => new RegExp(`^${key} = \\S`, 'm').test(source);
const source = (rel: string) => readFileSync(resolve(__dirname, rel), 'utf8').replace(/\r\n/g, '\n');
const chatSettings = source('ChatSettings.tsx');
const overlaySettings = source('OverlaySettings.tsx');
const overlayBuilder = source('../overlay/builder/OverlayBuilder.tsx');
const overlayHost = source('../overlay/builder/overlayHost.ts');

const providerPairs = (): [ProviderId, EventCategory, string][] =>
  Object.entries(PROVIDER_CATEGORY_LABELS).flatMap(([provider, labels]) =>
    Object.entries(labels ?? {}).map(([category, label]): [ProviderId, EventCategory, string] => [
      provider as ProviderId,
      category as EventCategory,
      String(label),
    ]),
  );

describe('chat event category labels', () => {
  it('reads every category through a key whose English is the overlay word', () => {
    for (const { id, label } of EVENT_CATEGORIES) {
      expect(eventCategoryLabel(t, id), id).toBe(label);
      expect(t(EVENT_CATEGORY_KEYS[id]), id).toBe(label);
    }
    for (const [provider, category, label] of providerPairs()) {
      const key = PROVIDER_CATEGORY_KEYS[provider]?.[category];
      expect(key, `${provider} ${category}`).toBeTruthy();
      expect(eventCategoryLabel(t, category, provider)).toBe(label);
      expect(t(key!)).toBe(label);
    }
  });

  it('has every key in all six locales', () => {
    const keys = [
      ...Object.values(EVENT_CATEGORY_KEYS),
      ...providerPairs().map(([provider, category]) => PROVIDER_CATEGORY_KEYS[provider]![category]!),
    ];
    for (const locale of LOCALES) {
      const source = ftl(locale);
      for (const key of keys) expect(hasKey(source, key), `${locale} ${key}`).toBe(true);
    }
  });

  it('lists Emote Chests under Twitch', () => {
    expect(PROVIDER_EVENT_CATEGORIES.twitch).toContain('legendary');
    expect(eventCategoryLabel(t, 'legendary', 'twitch')).toBe('Emote Chests');
  });

  it('is how Chat settings reads every chip and Event text label', () => {
    expect(chatSettings).toContain('label: eventCategoryLabel(t, cat, provider),');
    expect(chatSettings).toContain('{eventCategoryLabel(t, cat)}');
    expect(chatSettings).not.toContain('EVENT_CATEGORIES.find(');
    expect(chatSettings).toContain("(['subscription', 'gift', 'cheer', 'milestone', 'legendary'] as ChatEventCategory[])");
  });

  it('is how the overlay builder names its event chips in the app, while the site keeps English', () => {
    expect(overlaySettings).toContain('eventCategoryLabel: (category, provider) => eventCategoryLabel(t, category, provider),');
    expect(overlayBuilder).toContain('host.eventCategoryLabel?.(id as EventCategory, provider)');
    expect(overlayHost).toContain('eventCategoryLabel?(category: EventCategory, provider: ProviderId): string;');
    expect(overlayBuilder).not.toMatch(/from '[./]*i18n'/);
    expect(overlayHost).not.toMatch(/from '[./]*i18n'/);
  });
});
