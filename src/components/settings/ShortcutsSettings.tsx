// ShortcutsSettings: combined desktop page for keyboard shortcuts (Keybindings)
// and the Ctrl+K Command Palette guide + snippet manager. Keeping them stacked
// in one page lets SectionNav discover every section and lets deep links scroll
// straight to either side without nested tab state.

import KeybindingsSettings from './KeybindingsSettings';
import CommandPaletteSettings from './CommandPaletteSettings';

export default function ShortcutsSettings() {
  return (
    <div className="space-y-10">
      <KeybindingsSettings />
      <div className="border-t border-white/[0.06] pt-8">
        <CommandPaletteSettings embedded />
      </div>
    </div>
  );
}
