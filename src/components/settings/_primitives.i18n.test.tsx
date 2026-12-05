// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  descKey,
  SegmentedSelect,
  SettingsRow,
  SettingsSection,
  setPrimitiveTranslator,
} from './_primitives';
import { SubControl, SubControls } from '../plugins/settingsPageKit';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('Settings primitives auto-localization', () => {
  let host: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  let listeners: Set<() => void>;
  let dict: Record<string, string>;

  const installFakeTranslator = (initial: Record<string, string>) => {
    dict = initial;
    listeners = new Set();
    let current = (id: string, fallback: string) => dict[id] ?? fallback;
    setPrimitiveTranslator(
      (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      () => current,
    );
    return (next: Record<string, string>) => {
      dict = next;
      current = (id: string, fallback: string) => dict[id] ?? fallback;
      for (const l of listeners) l();
    };
  };

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    host.remove();
    setPrimitiveTranslator(
      () => () => {},
      () => (_id, fallback) => fallback,
    );
  });

  it('auto-translates section, row, subcontrol, and segmented options while keeping canonical English DOM anchors', async () => {
    const updateDict = installFakeTranslator({
      'settings-section-window': 'Fenêtre',
      'settings-section-window-desc': 'Comportement du bouton fermer.',
      'settings-row-close-button': 'Bouton fermer',
      'settings-row-close-button-desc': 'Action lors de la fermeture.',
      'settings-opt-always-quit': 'Toujours quitter',
      'settings-opt-always-minimize': 'Toujours réduire',
      'settings-sub-hover-expand': 'Déplier au survol',
    });

    await act(async () => {
      root.render(
        <SettingsSection label="Window" description="What the close button does.">
          <SettingsRow title="Close button" description="Default description.">
            <SegmentedSelect
              value="never"
              onChange={() => {}}
              options={[
                { value: 'always', label: 'Always minimize' },
                { value: 'never', label: 'Always quit' },
              ]}
            />
            <SubControls>
              <SubControl title="Hover expand" control={<span />} />
            </SubControls>
          </SettingsRow>
        </SettingsSection>,
      );
    });

    const section = host.querySelector('section');
    expect(section?.getAttribute('data-settings-section')).toBe('Window');
    expect(section?.getAttribute('data-settings-nav-label')).toBe('Fenêtre');
    expect(host.textContent).toContain('Fenêtre');
    expect(host.textContent).toContain('Comportement du bouton fermer.');

    const row = host.querySelector('[data-setting-row="Close button"]');
    expect(row).not.toBeNull();
    expect(host.textContent).toContain('Bouton fermer');
    expect(host.textContent).toContain('Action lors de la fermeture.');
    expect(host.textContent).toContain('Toujours réduire');
    expect(host.textContent).toContain('Toujours quitter');

    const sub = host.querySelector('[data-setting-row="Hover expand"]');
    expect(sub).not.toBeNull();
    expect(host.textContent).toContain('Déplier au survol');

    // Live locale switch updates rendered labels reactively
    await act(async () => {
      updateDict({
        'settings-section-window': 'Ventana',
        'settings-row-close-button': 'Botón de cierre',
      });
    });

    expect(section?.getAttribute('data-settings-nav-label')).toBe('Ventana');
    expect(host.textContent).toContain('Botón de cierre');
  });

  it('auto-translates slider value titles and dynamic descriptions via descKey fallback', async () => {
    const dynDesc = 'Keeps the first one and counts the rest onto it.';
    installFakeTranslator({
      'settings-row-start-volume': 'Volume initial',
      'settings-row-start-volume-desc': 'Le volume au lancement de chaque stream.',
      [descKey(dynDesc)]: 'Garde le premier et compte les suivants dessus.',
    });

    await act(async () => {
      root.render(
        <SettingsSection label="Playback">
          <SettingsRow
            title="Start volume: 80%"
            description="The volume every stream opens at before you adjust it."
          />
          <SettingsRow
            title="Collapse repeats"
            description={dynDesc}
          />
        </SettingsSection>,
      );
    });

    expect(host.textContent).toContain('Volume initial: 80%');
    expect(host.textContent).toContain('Le volume au lancement de chaque stream.');
    expect(host.textContent).toContain('Garde le premier et compte les suivants dessus.');
  });
});
