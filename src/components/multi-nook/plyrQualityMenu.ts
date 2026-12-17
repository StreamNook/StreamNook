/**
 * Injects and updates the Plyr Quality submenu shared by MultiNook grid tiles
 * and standalone popped-out MultiNook stream windows.
 */
import type { TranslateFn } from '../../i18n';
import { qualityLabel } from '../../utils/quality';

export interface AttachPlyrQualityMenuOptions {
  container: HTMLElement;
  availableQualities: string[];
  currentQuality?: string;
  autoQuality?: string;
  startedCap?: number | null;
  t: TranslateFn;
  onSelectQuality: (quality: string) => void;
}

export function formatPlyrQualityValue(
  t: TranslateFn,
  currentQuality?: string,
  autoQuality?: string,
  startedCap?: number | null,
): string {
  const capNote = startedCap ? ` · ${startedCap}p while small` : '';
  return `${qualityLabel(currentQuality || 'best', t, autoQuality)}${capNote}`;
}

export function updatePlyrQualityLabel(
  container: HTMLElement | null | undefined,
  t: TranslateFn,
  currentQuality?: string,
  autoQuality?: string,
  startedCap?: number | null,
): void {
  const value = container?.querySelector('[data-plyr="quality"] .plyr__menu__value');
  if (!value) return;
  value.textContent = formatPlyrQualityValue(t, currentQuality, autoQuality, startedCap);
}

export function attachPlyrQualityMenu({
  container,
  availableQualities,
  currentQuality,
  autoQuality,
  startedCap,
  t,
  onSelectQuality,
}: AttachPlyrQualityMenuOptions): void {
  if (availableQualities.length === 0) return;

  const settingsMenu = container.querySelector('.plyr__menu');
  if (!settingsMenu) return;

  settingsMenu.querySelector('[data-quality-menu]')?.remove();
  settingsMenu.querySelector('[data-plyr="quality"]')?.remove();

  const settingsHome = settingsMenu.querySelector('[role="menu"]');
  if (!settingsHome) return;

  const displayedQuality = currentQuality || 'best';

  const qualityMenuItem = document.createElement('button');
  qualityMenuItem.className = 'plyr__control plyr__control--forward';
  qualityMenuItem.setAttribute('data-plyr', 'quality');
  qualityMenuItem.setAttribute('type', 'button');
  qualityMenuItem.setAttribute('role', 'menuitem');
  qualityMenuItem.innerHTML = `<span>Quality<span class="plyr__menu__value">${formatPlyrQualityValue(t, displayedQuality, autoQuality, startedCap)}</span></span>`;
  qualityMenuItem.addEventListener('click', () => {
    const submenu = settingsMenu.querySelector('[data-quality-menu]');
    if (submenu) {
      settingsHome.setAttribute('hidden', '');
      submenu.removeAttribute('hidden');
    }
  });

  const speedOption = settingsHome.querySelector('[data-plyr="speed"]');
  if (speedOption) {
    settingsHome.insertBefore(qualityMenuItem, speedOption);
  } else {
    settingsHome.appendChild(qualityMenuItem);
  }

  const qualitySubmenu = document.createElement('div');
  qualitySubmenu.setAttribute('role', 'menu');
  qualitySubmenu.setAttribute('data-quality-menu', '');
  qualitySubmenu.setAttribute('hidden', '');
  qualitySubmenu.innerHTML = `
      <button class="plyr__control plyr__control--back" type="button" data-plyr="back">
        <span>Quality</span>
      </button>
      ${availableQualities
        .map(
          (quality) => `
        <button
          class="plyr__control"
          type="button"
          data-quality="${quality}"
          role="menuitemradio"
          aria-checked="${quality.toLowerCase() === displayedQuality.toLowerCase() ? 'true' : 'false'}"
        >
          <span>${qualityLabel(quality, t)}</span>
        </button>`,
        )
        .join('')}
    `;

  const menuContainer = settingsMenu.querySelector('.plyr__menu__container');
  menuContainer?.appendChild(qualitySubmenu);

  qualitySubmenu.querySelector('[data-plyr="back"]')?.addEventListener('click', () => {
    qualitySubmenu.setAttribute('hidden', '');
    settingsHome.removeAttribute('hidden');
  });

  qualitySubmenu.querySelectorAll('[data-quality]').forEach((btn) => {
    if (btn.getAttribute('data-plyr') === 'back') return;
    btn.addEventListener('click', () => {
      const selected = btn.getAttribute('data-quality');
      if (!selected) return;

      qualitySubmenu.querySelectorAll('[data-quality]').forEach((b) => {
        if (b.getAttribute('data-plyr') !== 'back') b.setAttribute('aria-checked', 'false');
      });
      btn.setAttribute('aria-checked', 'true');

      const valueSpan = settingsHome.querySelector('[data-plyr="quality"] .plyr__menu__value');
      if (valueSpan) valueSpan.textContent = qualityLabel(selected, t);

      qualitySubmenu.setAttribute('hidden', '');
      settingsHome.removeAttribute('hidden');

      onSelectQuality(selected);
    });
  });
}
