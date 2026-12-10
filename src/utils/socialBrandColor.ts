export function socialBrandColor(platform: string): string {
  switch (platform) {
    case 'instagram':
      return '#E1306C';
    case 'youtube':
      return '#FF0000';
    case 'tiktok':
      return '#FE2C55';
    case 'discord':
      return '#5865F2';
    case 'reddit':
      return '#FF4500';
    case 'facebook':
      return '#0866FF';
    case 'twitch':
      return '#9146FF';
    case 'kick':
      return '#53FC19';
    case 'snapchat':
      return '#FFFC00';
    case 'spotify':
      return '#1ED760';
    case 'linktree':
      return '#43E55E';
    case 'kofi':
      return '#FF6433';
    case 'bluesky':
      return '#0285FF';
    default:
      return 'var(--color-text-primary)';
  }
}
