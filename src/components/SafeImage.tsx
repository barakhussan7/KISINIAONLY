import React, { useEffect, useState } from 'react';
import { resolveDisplayImageUrl } from '../utils/storeHelpers';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel,
}) => {
  const { url: resolvedSrc } = resolveDisplayImageUrl(src, fallbackLabel || alt);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [resolvedSrc]);

  if (hasError || !resolvedSrc) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-light-primary-container via-light-surface-container-low to-light-secondary-container text-light-primary p-4 text-center ${className}`}
      >
        <span className="material-symbols-outlined text-[28px] mb-1 opacity-80" aria-hidden="true">
          restaurant
        </span>
        <span className="font-label text-label-sm text-light-on-primary-container line-clamp-2 max-w-[180px]">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
};
