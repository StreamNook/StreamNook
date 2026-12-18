// CommandPaletteSettings: settings tab that documents every Command Palette
// feature AND lets the user manage their snippet library (favorites, aliases,
// custom additions). The wiki is inline rather than linked to external docs so
// it stays in lockstep with the implementation.

import { useMemo, useState } from 'react';
import { Star, Pencil, Trash2, Plus, Save, X as XIcon, Copy } from 'lucide-react';
import { useAppStore } from '../../stores/AppStore';
import { Dropdown } from '../ui/Dropdown';
import { useSnippetStore } from '../../stores/snippetStore';
import { getBuiltInSnippets, type Snippet } from '../../utils/commandPaletteCopypastas';
import { copyToClipboard } from '../../utils/commandPaletteSources';
import { SettingsSection } from './_primitives';
import { useT, type TranslateFn } from '../../i18n';
import { Rich } from '../../i18n/Rich';

const SNIPPET_CATEGORIES: Snippet['category'][] = [
  'Classic',
  'Hype',
  'Reaction',
  'F / RIP',
  'Forsen Lore',
  'Long Classic',
  'Meme',
  'Chat Commands',
];

const SNIPPET_CATEGORY_KEYS: Record<Snippet['category'], string> = {
  Classic: 'command-palette-settings-category-classic',
  Hype: 'command-palette-settings-category-hype',
  Reaction: 'command-palette-settings-category-reaction',
  'F / RIP': 'command-palette-settings-category-f-rip',
  'Forsen Lore': 'command-palette-settings-category-forsen-lore',
  'Long Classic': 'command-palette-settings-category-long-classic',
  Meme: 'command-palette-settings-category-meme',
  'Chat Commands': 'command-palette-settings-category-chat-commands',
};

function categoryLabel(t: TranslateFn, category: Snippet['category']): string {
  return t(SNIPPET_CATEGORY_KEYS[category]);
}

export default function CommandPaletteSettings({ embedded = false }: { embedded?: boolean } = {}) {
  return (
    <div id="settings-section-command-palette" className="space-y-8">
      <Hero embedded={embedded} />
      <KeyboardShortcuts embedded={embedded} />
      <SectionsWalkthrough />
      <SnippetManager />
    </div>
  );
}

function Hero({ embedded }: { embedded: boolean }) {
  const openCommandPalette = useAppStore((s) => s.openCommandPalette);
  const closeSettings = useAppStore((s) => s.closeSettings);
  const t = useT();
  return (
    <div className="space-y-3">
      {embedded && (
        <div>
          <h3 className="text-[14px] font-semibold text-textPrimary">{t('command-palette-settings-title')}</h3>
          <p className="mt-0.5 text-[12px] text-textMuted">
            {t('command-palette-settings-subtitle')}
          </p>
        </div>
      )}
      <div className="rounded-xl border border-white/5 bg-gradient-to-br from-white/[0.04] to-white/[0.01] p-5">
        <p className="text-sm text-textSecondary leading-relaxed">
          <Rich id="command-palette-settings-intro" tags={{ kbd: (c) => <Kbd>{c}</Kbd> }} />
        </p>
        <button
          type="button"
          onClick={() => {
            closeSettings();
            setTimeout(() => openCommandPalette(), 60);
          }}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-background transition-colors hover:bg-accent-hover"
        >
          {t('command-palette-settings-try-it-now')}{' '}
          <kbd
            className="rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold"
            style={{ background: 'rgba(0, 0, 0, 0.16)', color: 'inherit' }}
          >
            Ctrl+K
          </kbd>
        </button>
      </div>
    </div>
  );
}

function KeyboardShortcuts({ embedded }: { embedded: boolean }) {
  const t = useT();
  return (
    <SettingsSection
      id="settings-section-keyboard"
      label="Keyboard Shortcuts"
      shownLabel={embedded ? t('command-palette-settings-palette-shortcuts') : undefined}
    >
      <ShortcutRow chord={['Ctrl', 'K']} desc={t('command-palette-settings-shortcut-toggle')} />
      <ShortcutRow chord={['↑']} desc={t('command-palette-settings-shortcut-up')} />
      <ShortcutRow chord={['↓']} desc={t('command-palette-settings-shortcut-down')} />
      <ShortcutRow chord={['Enter']} desc={t('command-palette-settings-shortcut-run')} />
      <ShortcutRow chord={['Esc']} desc={t('command-palette-settings-shortcut-close')} />
      <ShortcutRow chord={['Home']} desc={t('command-palette-settings-shortcut-first')} />
      <ShortcutRow chord={['End']} desc={t('command-palette-settings-shortcut-last')} />
    </SettingsSection>
  );
}

function ShortcutRow({ chord, desc }: { chord: string[]; desc: string }) {
  return (
    <div className="settings-row -mx-4 px-4 py-3 flex items-center justify-between gap-4">
      <div className="text-sm text-textSecondary">{desc}</div>
      <div className="flex items-center gap-1">
        {chord.map((k, i) => (
          <span key={i} className="inline-flex items-center">
            {i > 0 && <span className="mx-1 text-textMuted">+</span>}
            <Kbd>{k}</Kbd>
          </span>
        ))}
      </div>
    </div>
  );
}

function SectionsWalkthrough() {
  const t = useT();
  return (
    <SettingsSection label="Palette Sections" bare>
      <div className="grid gap-2">
        <SectionRow name={t('palette-section-quick-actions')} desc={t('command-palette-settings-section-quick-actions-desc')} />
        <SectionRow name={t('palette-section-current-stream')} desc={t('command-palette-settings-section-current-stream-desc')} />
        <SectionRow name={t('palette-section-share')} desc={t('command-palette-settings-section-share-desc')} />
        <SectionRow name={t('palette-section-settings')} desc={t('command-palette-settings-section-settings-desc')} />
        <SectionRow name={t('palette-section-categories')} desc={t('command-palette-settings-section-categories-desc')} />
        <SectionRow name={t('palette-section-followed-channels')} desc={t('command-palette-settings-section-followed-desc')} />
        <SectionRow name={t('palette-section-recent-chatters')} desc={t('command-palette-settings-section-chatters-desc')} />
        <SectionRow name={t('palette-section-streamers')} desc={t('command-palette-settings-section-streamers-desc')} />
        <SectionRow name={t('palette-section-snippets')} desc={t('command-palette-settings-section-snippets-desc')} />
        <SectionRow name={t('palette-section-recent')} desc={t('command-palette-settings-section-recent-desc')} />
      </div>
    </SettingsSection>
  );
}

function SectionRow({ name, desc }: { name: string; desc: string }) {
  return (
    <div className="rounded-lg border border-white/5 bg-white/[0.02] px-4 py-3">
      <div className="text-sm font-semibold text-textPrimary">{name}</div>
      <div className="text-[12px] text-textSecondary mt-0.5 leading-relaxed">{desc}</div>
    </div>
  );
}

function SnippetManager() {
  const customSnippets = useSnippetStore((s) => s.customSnippets);
  const favoriteIds = useSnippetStore((s) => s.favoriteIds);
  const aliases = useSnippetStore((s) => s.aliases);
  const toggleFavorite = useSnippetStore((s) => s.toggleFavorite);
  const setAlias = useSnippetStore((s) => s.setAlias);
  const removeCustomSnippet = useSnippetStore((s) => s.removeCustomSnippet);
  const t = useT();

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<Snippet['category'] | 'All' | 'Favorites'>('All');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const allSnippets = useMemo<Snippet[]>(
    () => [...getBuiltInSnippets(t), ...customSnippets],
    [customSnippets, t],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allSnippets.filter((s) => {
      if (categoryFilter === 'Favorites') {
        if (!favoriteIds.has(s.id)) return false;
      } else if (categoryFilter !== 'All') {
        if (s.category !== categoryFilter) return false;
      }
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.content.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        (s.keywords ?? '').toLowerCase().includes(q)
      );
    });
  }, [allSnippets, query, categoryFilter, favoriteIds]);

  return (
    <section id="settings-section-snippets">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div>
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-textPrimary">{t('command-palette-settings-snippet-manager')}</h3>
          <p className="text-xs text-textSecondary mt-0.5">
            {t('command-palette-settings-snippet-manager-desc')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg bg-accent/15 hover:bg-accent/25 border border-transparent px-3 py-2 text-sm font-semibold text-accent transition-colors"
        >
          <Plus size={14} /> {showAddForm ? t('command-palette-settings-hide-form') : t('command-palette-settings-add-custom')}
        </button>
      </div>

      {showAddForm && <AddCustomForm onDone={() => setShowAddForm(false)} />}

      <div className="flex flex-wrap items-center gap-2 mb-3">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('command-palette-settings-search-snippets-placeholder')}
          aria-label={t('command-palette-settings-search-snippets')}
          className="flex-1 min-w-[200px] rounded-md border border-white/10 bg-black/30 px-3 py-1.5 text-sm text-textPrimary placeholder:text-textMuted focus:border-accent/60 focus:outline-none"
        />
        <CategoryPill label={t('common-all')} active={categoryFilter === 'All'} onClick={() => setCategoryFilter('All')} />
        <CategoryPill label={t('command-palette-settings-filter-favorites')} active={categoryFilter === 'Favorites'} onClick={() => setCategoryFilter('Favorites')} />
        {SNIPPET_CATEGORIES.map((c) => (
          <CategoryPill key={c} label={categoryLabel(t, c)} active={categoryFilter === c} onClick={() => setCategoryFilter(c)} />
        ))}
      </div>

      <div className="text-[11px] text-textMuted mb-2">
        {t('command-palette-settings-counts', {
          shown: filtered.length,
          total: allSnippets.length,
          favorites: favoriteIds.size,
          aliased: aliases.size,
          custom: customSnippets.length,
        })}
      </div>

      <div className="rounded-lg border border-white/5 hairline-y max-h-[420px] overflow-y-auto scrollbar-thin">
        {filtered.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-textMuted">{t('command-palette-settings-no-match')}</div>
        ) : (
          filtered.map((s) => (
            <SnippetRow
              key={s.id}
              snippet={s}
              isFavorite={favoriteIds.has(s.id)}
              alias={aliases.get(s.id)}
              isCustom={'custom' in s && (s as { custom?: boolean }).custom === true}
              isEditing={editingId === s.id}
              onStartEdit={() => setEditingId(s.id)}
              onStopEdit={() => setEditingId(null)}
              onToggleFavorite={() => toggleFavorite(s.id)}
              onSetAlias={(alias) => setAlias(s.id, alias)}
              onRemove={() => removeCustomSnippet(s.id)}
            />
          ))
        )}
      </div>
    </section>
  );
}

function CategoryPill({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
        active
          ? 'bg-accent/20 text-accent border border-transparent shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-accent)_35%,transparent)]'
          : 'bg-white/[0.03] text-textSecondary border border-transparent hover:bg-white/[0.06] hover:text-textPrimary'
      }`}
    >
      {label}
    </button>
  );
}

interface SnippetRowProps {
  snippet: Snippet;
  isFavorite: boolean;
  alias?: string;
  isCustom: boolean;
  isEditing: boolean;
  onStartEdit: () => void;
  onStopEdit: () => void;
  onToggleFavorite: () => void;
  onSetAlias: (alias: string) => void;
  onRemove: () => void;
}

function SnippetRow({
  snippet,
  isFavorite,
  alias,
  isCustom,
  isEditing,
  onStartEdit,
  onStopEdit,
  onToggleFavorite,
  onSetAlias,
  onRemove,
}: SnippetRowProps) {
  const updateCustomSnippet = useSnippetStore((s) => s.updateCustomSnippet);
  const t = useT();
  const [aliasDraft, setAliasDraft] = useState(alias ?? '');
  const [contentDraft, setContentDraft] = useState(snippet.content);
  const [titleDraft, setTitleDraft] = useState(snippet.title);

  return (
    <div className="px-4 py-3">
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onToggleFavorite}
          aria-label={isFavorite ? t('command-palette-settings-unfavorite') : t('common-favorite')}
          className={`mt-0.5 p-1 rounded transition-colors ${
            isFavorite ? 'text-amber-400 hover:text-amber-300' : 'text-textMuted hover:text-textPrimary'
          }`}
        >
          <Star size={16} className={isFavorite ? 'fill-amber-400' : ''} />
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-sm font-semibold text-textPrimary truncate">{snippet.title}</span>
            <CategoryBadge category={snippet.category} />
            {isCustom && (
              <span className="rounded bg-violet-400/15 text-violet-300 px-1.5 py-0.5 text-[10px] uppercase tracking-wide font-semibold">
                {t('common-custom')}
              </span>
            )}
          </div>

          {isEditing && isCustom ? (
            <div className="space-y-2 mt-2">
              <label className="block">
                <span className="mb-1 block text-[11px] text-textMuted">{t('command-palette-settings-field-title')}</span>
                <input
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  placeholder={t('command-palette-settings-field-title')}
                  className="w-full rounded-md border border-white/10 bg-black/30 px-2.5 py-1.5 text-sm text-textPrimary"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] text-textMuted">{t('command-palette-settings-field-content')}</span>
                <textarea
                  value={contentDraft}
                  onChange={(e) => setContentDraft(e.target.value)}
                  placeholder={t('command-palette-settings-field-content')}
                  rows={3}
                  className="w-full rounded-md border border-white/10 bg-black/30 px-2.5 py-1.5 text-sm text-textPrimary font-mono"
                />
              </label>
            </div>
          ) : (
            <pre className="mt-1 whitespace-pre-wrap text-[12px] text-textSecondary leading-relaxed line-clamp-3 font-sans">
              {snippet.content}
            </pre>
          )}

          <div className="mt-2 flex items-center gap-2 flex-wrap">
            <label className="text-[11px] text-textMuted">{t('command-palette-settings-alias')}</label>
            <input
              type="text"
              value={aliasDraft}
              onChange={(e) => setAliasDraft(e.target.value)}
              onBlur={() => {
                if (aliasDraft !== (alias ?? '')) onSetAlias(aliasDraft);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  (e.target as HTMLInputElement).blur();
                }
              }}
              placeholder={t('command-palette-settings-alias-none')}
              className="rounded border border-white/10 bg-black/30 px-2 py-0.5 text-[12px] text-textPrimary font-mono w-32 focus:border-accent/60 focus:outline-none"
            />
            <span className="text-[10px] text-textMuted">
              {alias ? t('command-palette-settings-alias-boost', { alias }) : t('command-palette-settings-alias-bind')}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            type="button"
            onClick={() => copyToClipboard(snippet.content, t('command-palette-settings-copied', { title: snippet.title }))}
            aria-label={t('common-copy')}
            className="p-1.5 rounded text-textMuted hover:text-textPrimary hover:bg-white/[0.06] transition-colors"
          >
            <Copy size={14} />
          </button>
          {isCustom && (
            <>
              {isEditing ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      updateCustomSnippet(snippet.id, { title: titleDraft, content: contentDraft });
                      onStopEdit();
                    }}
                    aria-label={t('common-save')}
                    className="p-1.5 rounded text-emerald-400 hover:text-emerald-300 hover:bg-white/[0.06] transition-colors"
                  >
                    <Save size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={onStopEdit}
                    aria-label={t('common-cancel')}
                    className="p-1.5 rounded text-textMuted hover:text-textPrimary hover:bg-white/[0.06] transition-colors"
                  >
                    <XIcon size={14} />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onStartEdit}
                  aria-label={t('common-edit')}
                  className="p-1.5 rounded text-textMuted hover:text-textPrimary hover:bg-white/[0.06] transition-colors"
                >
                  <Pencil size={14} />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (confirm(t('command-palette-settings-delete-confirm', { title: snippet.title }))) onRemove();
                }}
                aria-label={t('common-delete')}
                className="p-1.5 rounded text-rose-400 hover:text-rose-300 hover:bg-white/[0.06] transition-colors"
              >
                <Trash2 size={14} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function CategoryBadge({ category }: { category: Snippet['category'] }) {
  const t = useT();
  return (
    <span className="rounded bg-white/[0.06] text-textSecondary px-1.5 py-0.5 text-[10px] uppercase tracking-wide font-semibold">
      {categoryLabel(t, category)}
    </span>
  );
}

function AddCustomForm({ onDone }: { onDone: () => void }) {
  const addCustomSnippet = useSnippetStore((s) => s.addCustomSnippet);
  const setAlias = useSnippetStore((s) => s.setAlias);
  const t = useT();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<Snippet['category']>('Meme');
  const [alias, setAliasInput] = useState('');

  const submit = () => {
    if (!title.trim() || !content.trim()) {
      useAppStore.getState().addToast(t('command-palette-settings-required'), 'warning');
      return;
    }
    const id = addCustomSnippet({ title, category, content });
    if (alias.trim()) setAlias(id, alias.trim());
    useAppStore.getState().addToast(t('command-palette-settings-added', { title }), 'success');
    setTitle('');
    setContent('');
    setAliasInput('');
    setCategory('Meme');
    onDone();
  };

  return (
    <div className="mb-4 rounded-lg border border-accent/30 bg-accent/[0.04] p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Plus size={14} className="text-accent" />
        <h4 className="text-sm font-semibold text-textPrimary">{t('command-palette-settings-new-snippet')}</h4>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col">
          <span className="mb-1 block text-xs text-textMuted">{t('command-palette-settings-field-title')}</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('command-palette-settings-title-placeholder')}
            className="rounded-md border border-white/10 bg-black/30 px-3 py-1.5 text-sm text-textPrimary"
          />
        </label>
        <div>
          <span className="mb-1 block text-xs text-textMuted">{t('command-palette-settings-field-category')}</span>
          <Dropdown
            value={category}
            onChange={setCategory}
            className="w-full"
            ariaLabel={t('command-palette-settings-category-aria')}
            options={SNIPPET_CATEGORIES.map((c) => ({ value: c as Snippet['category'], label: categoryLabel(t, c) }))}
          />
        </div>
      </div>
      <label className="block">
        <span className="mb-1 block text-xs text-textMuted">{t('command-palette-settings-field-content')}</span>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={t('command-palette-settings-content-placeholder')}
          rows={4}
          className="w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-textPrimary font-mono"
        />
      </label>
      <div className="flex items-center gap-2">
        <label className="text-xs text-textMuted">{t('command-palette-settings-alias-optional')}</label>
        <input
          value={alias}
          onChange={(e) => setAliasInput(e.target.value)}
          placeholder={t('command-palette-settings-alias-example')}
          className="rounded-md border border-white/10 bg-black/30 px-3 py-1 text-xs text-textPrimary font-mono w-32"
        />
        <span className="text-[10px] text-textMuted">{t('command-palette-settings-alias-hint')}</span>
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onDone}
          className="rounded-md px-3 py-1.5 text-sm text-textSecondary hover:text-textPrimary"
        >
          {t('common-cancel')}
        </button>
        <button
          type="button"
          onClick={submit}
          className="rounded-md bg-accent px-3 py-1.5 text-sm font-semibold text-background hover:bg-accent-hover transition-colors"
        >
          {t('command-palette-settings-add-snippet')}
        </button>
      </div>
    </div>
  );
}

function Kbd({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      className={`inline-grid h-5 min-w-[1.5rem] place-items-center rounded border border-white/20 bg-white/[0.06] px-1.5 text-[10px] font-mono font-semibold text-textPrimary ${className}`}
    >
      {children}
    </kbd>
  );
}
