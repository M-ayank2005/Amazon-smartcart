'use client';

import { useState } from 'react';
import { Package } from 'lucide-react';

interface ProductImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
}

/**
 * Product image with graceful fallback.
 * If the image URL fails to load, shows a clean branded placeholder.
 */
export default function ProductImage({ src, alt, className = '' }: ProductImageProps) {
  const [hasError, setHasError] = useState(false);

  // Generate a consistent pastel color from the product name
  const hue = alt.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0) % 360;
  const bgColor = `hsl(${hue}, 25%, 94%)`;
  const iconColor = `hsl(${hue}, 30%, 65%)`;

  if (!src || hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center w-full h-full ${className}`}
        style={{ backgroundColor: bgColor }}
      >
        <Package className="w-8 h-8 mb-1.5" style={{ color: iconColor }} />
        <span
          className="text-[10px] font-medium text-center px-2 leading-tight line-clamp-2"
          style={{ color: iconColor }}
        >
          {alt}
        </span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setHasError(true)}
      loading="lazy"
    />
  );
}
