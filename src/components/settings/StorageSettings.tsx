// Desktop Storage & Backup page: Cache (disk cache, emote prefetch) and Backup (settings file location, export/restore).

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
