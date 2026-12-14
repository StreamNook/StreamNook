import React, { useState, useEffect } from 'react';

interface FallbackImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  fallbackUrls?: string[];
  onAllFailed?: (e: React.SyntheticEvent<HTMLImageElement>) => void;
}

export const FallbackImage: React.FC<FallbackImageProps> = ({
  src,
  fallbackUrls = [],
  onAllFailed,
  onError,
  ...props
}) => {
  const [currentSrc, setCurrentSrc] = useState(src);
  const [fallbackIndex, setFallbackIndex] = useState(0);

  useEffect(() => {
    queueMicrotask(() => {
      setCurrentSrc(src);
      setFallbackIndex(0);
    });
  }, [src]);

  const handleError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    if (fallbackIndex < fallbackUrls.length) {
      setCurrentSrc(fallbackUrls[fallbackIndex]);
      setFallbackIndex(prev => prev + 1);
    } else {
      e.currentTarget.style.display = 'none';
      onAllFailed?.(e);
      onError?.(e);
    }
  };

  return (
    <img
      {...props}
      src={currentSrc}
      loading="lazy"
      onError={handleError}
    />
  );
};

export default FallbackImage;
