// src/components/ui/RetryImage.tsx
'use client';
import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';

const MAX_RETRIES = 3;

type RetryImageProps = Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  src?: string;
};

// Shows an image and retries it a few times when the network drops it (slow connections).
// If every retry fails, it shows an icon in the same place instead of leaving a blank gap.
export function RetryImage({ src, alt, className, ...rest }: RetryImageProps) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  // A new image source starts fresh.
  useEffect(() => {
    setAttempt(0);
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className={`flex items-center justify-center bg-gray-100 text-gray-400 min-h-[96px] ${className ?? ''}`}>
        <ImageOff size={24} />
      </div>
    );
  }

  // Each retry adds a changing query value so the browser asks the server again.
  const separator = src.includes('?') ? '&' : '?';
  const current = attempt === 0 ? src : `${src}${separator}retry=${attempt}`;

  return (
    <img
      {...rest}
      src={current}
      alt={alt}
      className={className}
      onError={() => {
        if (attempt < MAX_RETRIES) {
          setTimeout(() => setAttempt((a) => a + 1), 1500 * (attempt + 1));
        } else {
          setFailed(true);
        }
      }}
    />
  );
}
