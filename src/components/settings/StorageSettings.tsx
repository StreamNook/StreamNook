// StorageSettings: combined desktop page for Cache (disk cache & emote prefetch)
// and Backup (settings file location & export/restore). Both pairs are compact
// maintenance sections that live naturally under Storage & Backup.

import CacheSettings from './CacheSettings';
import BackupSettings from './BackupSettings';

export default function StorageSettings() {
  return (
    <div className="space-y-10">
      <CacheSettings />
      <div className="border-t border-white/[0.06] pt-8">
        <BackupSettings />
      </div>
    </div>
  );
}
