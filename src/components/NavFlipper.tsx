import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { tagForwardFits, tagReturnTarget, useAppStore, type TagPageReturn } from '../stores/AppStore';
import { Tooltip } from './ui/Tooltip';
import { useT, type TranslateFn } from '../i18n';

/** Back from the Tag page says where it lands. */
function tagBackLabel(to: TagPageReturn, t: TranslateFn): string {
  switch (to.tab) {
    case 'following':
      return t('nav-flipper-back-following');
    case 'recommended':
      return t('nav-flipper-back-discover');
    case 'browse':
      return t('nav-flipper-back-categories');
    case 'category':
      return to.category?.name
        ? t('nav-flipper-back-to-name', { name: to.category.name })
        : t('nav-flipper-back-category');
    case 'search':
      return t('nav-flipper-back-search');
    default:
      return t('common-back');
  }
}

/** The app's one navigation control: back and forward in the title bar.
 *  Path, outermost first: browse <-> category <-> (Home) <-> stream, with the
 *  Tag page (SN-298) one step in from wherever it was opened.
 *  The unavailable half stays in place so the control never changes width. */
const NavFlipper = () => {
  // Actions are stable for the store's lifetime, so take them without
  // subscribing; state goes through a shallow-compared selector.
  const t = useT();
  const { navigateBack, navigateForward } = useAppStore.getState();
  const {
    isHomeActive,
    streamUrl,
    homeActiveTab,
    selectedCategory,
    lastExitedCategory,
    providerCategory,
    lastExitedProviderCategory,
    tagReturn,
    lastExitedTag,
    isAuthenticated,
  } = useAppStore(
    useShallow((s) => ({
      isHomeActive: s.isHomeActive,
      streamUrl: s.streamUrl,
      homeActiveTab: s.homeActiveTab,
      selectedCategory: s.homeSelectedCategory,
      lastExitedCategory: s.homeLastExitedCategory,
      providerCategory: s.homeProviderCategory,
      lastExitedProviderCategory: s.homeLastExitedProviderCategory,
      tagReturn: s.homeTagReturn,
      lastExitedTag: s.homeLastExitedTag,
      isAuthenticated: s.isAuthenticated,
    })),
  );

  const watching = !isHomeActive && !!streamUrl;
  const inCategory =
    (homeActiveTab === 'category' && !!selectedCategory) || (homeActiveTab === 'browse' && !!providerCategory);
  const onTagPage = homeActiveTab === 'tag';
  const canBack = watching || inCategory || onTagPage;
  // Same order as navigateForward: the Tag page, Twitch's step, then the platform's, then the stream.
  const tagForward = tagForwardFits(lastExitedTag, homeActiveTab, selectedCategory);
  const reenter =
    !tagForward && homeActiveTab === 'browse'
      ? lastExitedCategory ?? (providerCategory ? null : lastExitedProviderCategory)
      : null;
  const canForward = isHomeActive && (tagForward || !!reenter || !!streamUrl);

  // Nowhere to go in either direction means the control has no job. It is the
  // one moment it should be absent rather than merely dim: two dead halves
  // read as broken, where no control at all reads as "you are at the start".
  if (!canBack && !canForward) return null;

  const backLabel = watching
    ? t('nav-flipper-keep-browsing')
    : onTagPage
      ? tagBackLabel(tagReturnTarget(tagReturn, isAuthenticated), t)
      : t('nav-flipper-back-browse');
  // A category copy that is still waiting for its name (a link before its answer) has no name to say.
  const reenterLabel = reenter
    ? reenter.name
      ? t('nav-flipper-back-to-name', { name: reenter.name })
      : t('nav-flipper-back-category')
    : null;
  const forwardLabel = tagForward ? t('nav-flipper-back-tagged') : (reenterLabel ?? t('nav-flipper-return-stream'));

  return (
    <div className="chrome-glaze nav-flipper">
      <Tooltip content={backLabel} delay={200}>
        <button
          type="button"
          className="nav-flipper-btn"
          disabled={!canBack}
          aria-label={backLabel}
          onClick={() => navigateBack()}
        >
          <ChevronLeft size={20} />
        </button>
      </Tooltip>

      <span className="nav-flipper-divider" aria-hidden="true" />

      <Tooltip content={forwardLabel} delay={200}>
        <button
          type="button"
          className="nav-flipper-btn"
          disabled={!canForward}
          aria-label={forwardLabel}
          onClick={() => navigateForward()}
        >
          <ChevronRight size={20} />
        </button>
      </Tooltip>
    </div>
  );
};

export default NavFlipper;
