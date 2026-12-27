import { useState } from 'react';
import { Layers } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function SafeImage({ src, alt, className = '', fallbackTitle }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#111216] text-[#9196A1] border border-[rgba(212,216,224,0.1)] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Layers className="w-6 h-6 mb-2 text-[#C4C8D0]" strokeWidth={1.5} />
        <span className="text-xs tracking-wide">{fallbackTitle ?? alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
