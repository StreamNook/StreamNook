import React from 'react';
import {
  Broadcast,
  Eye,
  Lightning,
  Shield,
  SlidersHorizontal,
  Sparkle,
} from 'phosphor-react';

export interface ChatProfileIconGlyphProps {
  icon?: string | null;
  size?: number;
  weight?: 'thin' | 'light' | 'regular' | 'bold' | 'fill' | 'duotone';
  className?: string;
  style?: React.CSSProperties;
}

export const ChatProfileIconGlyph: React.FC<ChatProfileIconGlyphProps> = ({
  icon,
  size = 12,
  weight = 'bold',
  className,
  style,
}) => {
  switch (icon) {
    case 'eye':
      return <Eye size={size} weight={weight} className={className} style={style} aria-hidden />;
    case 'broadcast':
      return (
        <Broadcast size={size} weight={weight} className={className} style={style} aria-hidden />
      );
    case 'shield':
      return <Shield size={size} weight={weight} className={className} style={style} aria-hidden />;
    case 'lightning':
      return (
        <Lightning size={size} weight={weight} className={className} style={style} aria-hidden />
      );
    case 'sparkle':
      return <Sparkle size={size} weight={weight} className={className} style={style} aria-hidden />;
    default:
      return (
        <SlidersHorizontal
          size={size}
          weight={weight}
          className={className}
          style={style}
          aria-hidden
        />
      );
  }
};
